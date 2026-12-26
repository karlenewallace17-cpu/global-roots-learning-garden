-- Investigation and term titles from the approved scope and sequence
-- (04_Master_Curriculum/scope_and_sequence.csv). Data only; no schema change.
begin;

update public.terms t set name = v.name
from (values
  (1, 'Discovering Myself and My World'),
  (2, 'Exploring How the World Works'),
  (3, 'Creating Our Future')
) as v(number, name)
where t.number = v.number;

update public.investigations i set title = v.title
from (values
  (1, 'Wonderful Me'),
  (2, 'Families and Communities'),
  (3, 'Our Caribbean World'),
  (4, 'Little Farmers'),
  (5, 'Music and Sound'),
  (6, 'Little Engineers'),
  (7, 'Ocean Explorers'),
  (8, 'Weather Scientists'),
  (9, 'Things That Move'),
  (10, 'Little Entrepreneurs'),
  (11, 'Robots and AI'),
  (12, 'Space and Our World')
) as v(number, title)
where i.number = v.number;

commit;
