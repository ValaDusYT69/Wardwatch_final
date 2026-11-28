insert into public.departments(name,description) values
('Road Maintenance','Roads, potholes, drains and transport infrastructure'),
('Sanitation','Waste collection, public cleaning and sanitation'),
('Water Supply','Water access, pipe leaks and drainage'),
('Street Lighting','Public street lights and electrical fixtures'),
('Parks and Environment','Public parks, trees and environmental issues')
on conflict(name) do update set description=excluded.description;

insert into public.wards(name,code) values
('Ward 01','W-01'),('Ward 02','W-02'),('Ward 03','W-03'),('Ward 04','W-04'),('Ward 05','W-05')
on conflict do nothing;

insert into public.categories(name,description,suggested_department_id) values
('Pothole','Road surface damage', (select id from public.departments where name='Road Maintenance')),
('Drainage','Blocked or damaged drainage', (select id from public.departments where name='Water Supply')),
('Garbage','Uncollected waste or illegal dumping', (select id from public.departments where name='Sanitation')),
('Streetlight','Broken or non-functioning street light', (select id from public.departments where name='Street Lighting')),
('Parks','Park and public green-space damage', (select id from public.departments where name='Parks and Environment'))
on conflict(name) do update set description=excluded.description,suggested_department_id=excluded.suggested_department_id;
