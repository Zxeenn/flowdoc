-- Prebuilt, read-only system templates (user_id null, is_system true). Idempotent.
insert into public.templates (user_id, name, description, schema_json, is_system)
select null, 'Quote', 'Price quote with line items for a client.', $json$
{"version":1,"currency":"USD","fields":[
 {"id":"client_name","type":"text","label":"Client name","required":true,"placeholder":"Acme Corp"},
 {"id":"client_email","type":"text","label":"Client email","required":false},
 {"id":"quote_date","type":"date","label":"Quote date","required":true},
 {"id":"valid_until","type":"date","label":"Valid until","required":false},
 {"id":"items","type":"line_items","label":"Items","required":true},
 {"id":"terms","type":"textarea","label":"Terms","required":false,"default":"Payment due within 30 days of acceptance."},
 {"id":"notes","type":"textarea","label":"Notes","required":false},
 {"id":"client_signature","type":"signature","label":"Client acceptance","required":false}
]}$json$::jsonb, true
where not exists (select 1 from public.templates where is_system and name = 'Quote');

insert into public.templates (user_id, name, description, schema_json, is_system)
select null, 'Purchase Order', 'Purchase order to a vendor with line items and payment terms.', $json$
{"version":1,"currency":"USD","fields":[
 {"id":"po_number","type":"text","label":"PO number","required":true},
 {"id":"order_date","type":"date","label":"Order date","required":true},
 {"id":"vendor_name","type":"text","label":"Vendor","required":true},
 {"id":"vendor_address","type":"textarea","label":"Vendor address","required":false},
 {"id":"ship_to","type":"textarea","label":"Ship to","required":false},
 {"id":"payment_terms","type":"select","label":"Payment terms","required":true,"options":["Due on receipt","Net 15","Net 30","Net 60"],"default":"Net 30"},
 {"id":"items","type":"line_items","label":"Items","required":true},
 {"id":"notes","type":"textarea","label":"Notes","required":false},
 {"id":"authorized_by","type":"signature","label":"Authorized by","required":false}
]}$json$::jsonb, true
where not exists (select 1 from public.templates where is_system and name = 'Purchase Order');

insert into public.templates (user_id, name, description, schema_json, is_system)
select null, 'Grant Application', 'Short-form grant application with budget table.', $json$
{"version":1,"currency":"USD","fields":[
 {"id":"applicant_name","type":"text","label":"Applicant name","required":true},
 {"id":"organization","type":"text","label":"Organization","required":false},
 {"id":"project_title","type":"text","label":"Project title","required":true},
 {"id":"project_summary","type":"textarea","label":"Project summary","required":true,"placeholder":"Describe the project in a few paragraphs."},
 {"id":"amount_requested","type":"currency","label":"Amount requested","required":true},
 {"id":"start_date","type":"date","label":"Project start","required":false},
 {"id":"end_date","type":"date","label":"Project end","required":false},
 {"id":"budget","type":"line_items","label":"Budget","required":false},
 {"id":"previous_funding","type":"checkbox","label":"Has received prior funding from this funder","required":false},
 {"id":"justification","type":"textarea","label":"Need and justification","required":true},
 {"id":"applicant_signature","type":"signature","label":"Applicant signature","required":false}
]}$json$::jsonb, true
where not exists (select 1 from public.templates where is_system and name = 'Grant Application');
