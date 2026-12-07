-- Snapshot of the fictional universities and programs in src/data/mockPrograms.js.
-- These school rows identify listings only, and their passwords are disabled.
INSERT INTO gradbridge.users (id, name, email, password_hash, role, school_name) VALUES
  ('ce1eb670-669f-4446-a6f1-8e5accd10001', 'GradBridge demo catalog', 's1@catalog.demo.example', '!', 'school', 'Northbridge University'),
  ('ce1eb670-669f-4446-a6f1-8e5accd10002', 'GradBridge demo catalog', 's2@catalog.demo.example', '!', 'school', 'Technische Hochschule Rhein'),
  ('ce1eb670-669f-4446-a6f1-8e5accd10003', 'GradBridge demo catalog', 's3@catalog.demo.example', '!', 'school', 'Delta University of Applied Sciences'),
  ('ce1eb670-669f-4446-a6f1-8e5accd10004', 'GradBridge demo catalog', 's4@catalog.demo.example', '!', 'school', 'Lakeshore University'),
  ('ce1eb670-669f-4446-a6f1-8e5accd10005', 'GradBridge demo catalog', 's5@catalog.demo.example', '!', 'school', 'Nile Graduate School'),
  ('ce1eb670-669f-4446-a6f1-8e5accd10006', 'GradBridge demo catalog', 's6@catalog.demo.example', '!', 'school', 'Politecnico del Lago');

INSERT INTO gradbridge.programs (id, school_id, details) VALUES
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40001', 'ce1eb670-669f-4446-a6f1-8e5accd10001', '{
  "title": "MSc Artificial Intelligence",
  "field": "Computer Science",
  "degreeType": "MSc",
  "country": "United Kingdom",
  "city": "Manchester",
  "tuition": 28000,
  "minGpa": 3.3,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 92
  },
  "deadline": "2027-01-31",
  "durationMonths": 12,
  "tags": [
    "Artificial Intelligence",
    "Machine Learning"
  ],
  "description": "A one-year taught program covering machine learning, deep learning, natural language processing and responsible AI, with a summer research project.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40002', 'ce1eb670-669f-4446-a6f1-8e5accd10002', '{
  "title": "M.Sc. Software Engineering",
  "field": "Computer Science",
  "degreeType": "MSc",
  "country": "Germany",
  "city": "Cologne",
  "tuition": 3000,
  "minGpa": 3,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 88
  },
  "deadline": "2027-03-15",
  "durationMonths": 24,
  "tags": [
    "Software Engineering",
    "Cybersecurity"
  ],
  "description": "A two-year research-oriented program on large-scale software systems, distributed systems and secure software development. Low tuition, English-taught.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40003', 'ce1eb670-669f-4446-a6f1-8e5accd10003', '{
  "title": "MSc Data Science & Society",
  "field": "Data Science",
  "degreeType": "MSc",
  "country": "Netherlands",
  "city": "Delft",
  "tuition": 19500,
  "minGpa": 3.2,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 90
  },
  "deadline": "2027-02-01",
  "durationMonths": 12,
  "tags": [
    "Machine Learning",
    "Policy"
  ],
  "description": "Combines statistics and machine learning with ethics and policy, preparing graduates to work on data problems in the public and private sectors.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40004', 'ce1eb670-669f-4446-a6f1-8e5accd10004', '{
  "title": "Master of Engineering in Robotics",
  "field": "Engineering",
  "degreeType": "MEng",
  "country": "Canada",
  "city": "Toronto",
  "tuition": 34000,
  "minGpa": 3,
  "languageReq": {
    "ielts": 7,
    "toefl": 100
  },
  "deadline": "2026-12-10",
  "durationMonths": 16,
  "tags": [
    "Robotics",
    "Artificial Intelligence"
  ],
  "description": "A professional master’s with courses in control, perception and autonomous systems, plus a four-month industry placement.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40005', 'ce1eb670-669f-4446-a6f1-8e5accd10005', '{
  "title": "MBA in Technology Management",
  "field": "Business",
  "degreeType": "MBA",
  "country": "Egypt",
  "city": "Cairo",
  "tuition": 9000,
  "minGpa": 2.7,
  "languageReq": {
    "ielts": 6,
    "toefl": 79
  },
  "deadline": "2027-04-30",
  "durationMonths": 18,
  "tags": [
    "Entrepreneurship",
    "Finance"
  ],
  "description": "An evening MBA for graduates who want to lead technology teams and start ventures. Includes a startup lab and mentorship from regional founders.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40006', 'ce1eb670-669f-4446-a6f1-8e5accd10006', '{
  "title": "MSc Sustainable Engineering",
  "field": "Engineering",
  "degreeType": "MSc",
  "country": "Italy",
  "city": "Como",
  "tuition": 4200,
  "minGpa": 2.9,
  "languageReq": {
    "ielts": 6,
    "toefl": 80
  },
  "deadline": "2027-02-28",
  "durationMonths": 24,
  "tags": [
    "Sustainability"
  ],
  "description": "Energy systems, circular design and life-cycle assessment, taught in English with projects alongside local manufacturers.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40007', 'ce1eb670-669f-4446-a6f1-8e5accd10001', '{
  "title": "MSc Finance & Economics",
  "field": "Economics",
  "degreeType": "MSc",
  "country": "United Kingdom",
  "city": "Manchester",
  "tuition": 31000,
  "minGpa": 3.4,
  "languageReq": {
    "ielts": 7,
    "toefl": 100
  },
  "deadline": "2027-01-15",
  "durationMonths": 12,
  "tags": [
    "Finance",
    "Policy"
  ],
  "description": "Quantitative finance, econometrics and macroeconomic policy, with an optional placement in the City of London.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40008', 'ce1eb670-669f-4446-a6f1-8e5accd10003', '{
  "title": "MSc Human-Computer Interaction & Design",
  "field": "Design",
  "degreeType": "MSc",
  "country": "Netherlands",
  "city": "Delft",
  "tuition": 18000,
  "minGpa": 3,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 90
  },
  "deadline": "2027-03-01",
  "durationMonths": 24,
  "tags": [
    "Human-Computer Interaction"
  ],
  "description": "Interaction design, user research and prototyping. Students build a portfolio through studio projects with industry partners.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40009', 'ce1eb670-669f-4446-a6f1-8e5accd10004', '{
  "title": "Master of Public Health",
  "field": "Public Health",
  "degreeType": "MPH",
  "country": "Canada",
  "city": "Toronto",
  "tuition": 26000,
  "minGpa": 3,
  "languageReq": {
    "ielts": 7,
    "toefl": 100
  },
  "deadline": "2027-01-20",
  "durationMonths": 20,
  "tags": [
    "Epidemiology",
    "Policy"
  ],
  "description": "Epidemiology, biostatistics and health policy with a field practicum in a public-health agency.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40010', 'ce1eb670-669f-4446-a6f1-8e5accd10002', '{
  "title": "M.Sc. Cybersecurity",
  "field": "Computer Science",
  "degreeType": "MSc",
  "country": "Germany",
  "city": "Cologne",
  "tuition": 3000,
  "minGpa": 3.2,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 88
  },
  "deadline": "2026-11-01",
  "durationMonths": 24,
  "tags": [
    "Cybersecurity"
  ],
  "description": "Network security, cryptography and secure systems. Admission for the winter intake has closed; listed so students can plan for next year.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40011', 'ce1eb670-669f-4446-a6f1-8e5accd10005', '{
  "title": "MSc Data Analytics",
  "field": "Data Science",
  "degreeType": "MSc",
  "country": "Egypt",
  "city": "Cairo",
  "tuition": 7500,
  "minGpa": 2.8,
  "languageReq": null,
  "deadline": "2027-05-15",
  "durationMonths": 18,
  "tags": [
    "Machine Learning",
    "Finance"
  ],
  "description": "Applied analytics with Python and SQL, dashboards and forecasting. No English test needed for graduates of English-taught programs.",
  "demoCatalog": true
}'::jsonb),
  ('c03d56a3-5a5c-4467-ab39-ce66f5e40012', 'ce1eb670-669f-4446-a6f1-8e5accd10006', '{
  "title": "MSc Management & Marketing",
  "field": "Business",
  "degreeType": "MSc",
  "country": "Spain",
  "city": "Barcelona (partner campus)",
  "tuition": 16000,
  "minGpa": 2.8,
  "languageReq": {
    "ielts": 6.5,
    "toefl": 85
  },
  "deadline": "2027-04-01",
  "durationMonths": 12,
  "tags": [
    "Marketing",
    "Entrepreneurship"
  ],
  "description": "Brand strategy, digital marketing and consumer research, delivered at a partner campus in Barcelona.",
  "demoCatalog": true
}'::jsonb);
