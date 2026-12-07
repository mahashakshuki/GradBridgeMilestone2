-- These school rows identify public listings only. The reserved emails and
-- disabled password markers do not represent accounts operated by the schools.
INSERT INTO gradbridge.users (id, name, email, password_hash, role, school_name) VALUES
  ('3a208dec-5621-4920-8e3a-d919a0f907c1', 'GradBridge catalog', 'washington@catalog.gradbridge.example', '!', 'school', 'University of Washington'),
  ('3a208dec-5621-4920-8e3a-d919a0f907c2', 'GradBridge catalog', 'ucl@catalog.gradbridge.example', '!', 'school', 'University College London'),
  ('3a208dec-5621-4920-8e3a-d919a0f907c3', 'GradBridge catalog', 'sydney@catalog.gradbridge.example', '!', 'school', 'The University of Sydney'),
  ('3a208dec-5621-4920-8e3a-d919a0f907c4', 'GradBridge catalog', 'toronto@catalog.gradbridge.example', '!', 'school', 'University of Toronto');

INSERT INTO gradbridge.programs (id, school_id, details) VALUES
  ('ae23c536-65f1-4e2c-ae86-6eaa7504f4c1', '3a208dec-5621-4920-8e3a-d919a0f907c1', '{
    "title": "Master of Science in Data Science",
    "degreeType": "MSc",
    "field": "Computer Science",
    "country": "United States",
    "city": "Seattle",
    "minGpa": 3.0,
    "languageReq": {"ielts": 7.5},
    "deadline": "2027-01-19",
    "tags": ["Data Science", "Machine Learning", "Statistics"],
    "description": "An interdisciplinary program combining statistics, computing, and communication. Courses cover areas such as machine learning and data visualization, and students apply their skills in a capstone.",
    "catalog": {
      "url": "https://www.washington.edu/datasciencemasters/admission-requirements/",
      "campus": "washington",
      "checkedOn": "2026-12-07",
      "intake": "Autumn 2027",
      "deadlineNote": "19 January for applicants who need an F-1 visa. The other published deadline is 8 April 2027. Check local cutoff times on the university page.",
      "requirements": "The published 3.0 GPA applies to the last two years of graded study. The program lists IELTS 7.5 when English evidence is required, with other proof options described on the university site.",
      "tuitionNote": "USD 55,980 estimated total tuition at 2026–27 rates. The university projects an increase for Autumn 2027 entrants.",
      "tuitionUrl": "https://www.washington.edu/datasciencemasters/tuitionfinancialaid/"
    }
  }'::jsonb),
  ('ae23c536-65f1-4e2c-ae86-6eaa7504f4c2', '3a208dec-5621-4920-8e3a-d919a0f907c2', '{
    "title": "Data Science MSc",
    "degreeType": "MSc",
    "field": "Computer Science",
    "country": "United Kingdom",
    "city": "London",
    "durationMonths": 12,
    "deadline": "2027-03-22",
    "tags": ["Data Science", "Machine Learning", "Statistics"],
    "description": "A degree in statistical and computational methods for analyzing data. The course includes a summer research project and offers full-time and part-time study routes.",
    "catalog": {
      "url": "https://www.ucl.ac.uk/study/prospective-students/graduate/courses/data-science-msc",
      "campus": "ucl",
      "checkedOn": "2026-12-07",
      "intake": "September 2027",
      "deadlineNote": "22 March for applicants who require a visa. UCL lists 27 August 2027 for applicants who do not require one. Both deadlines are at 5 pm UK time.",
      "requirements": "UCL specifies a UK degree classification or equivalent. Consult the course page for quantitative prerequisites and English proficiency criteria.",
      "tuitionNote": "GBP 48,600 international and GBP 21,500 UK for the 2027–28 full-time route."
    }
  }'::jsonb),
  ('ae23c536-65f1-4e2c-ae86-6eaa7504f4c3', '3a208dec-5621-4920-8e3a-d919a0f907c3', '{
    "title": "Master of Data Science",
    "degreeType": "MSc",
    "field": "Computer Science",
    "country": "Australia",
    "city": "Sydney",
    "durationMonths": 18,
    "tags": ["Data Science", "Machine Learning", "Statistics"],
    "description": "An applied program for students with a quantitative background, with study in data analysis, machine learning, and methods for communicating findings.",
    "catalog": {
      "url": "https://www.sydney.edu.au/courses/courses/pc/master-of-data-science0.html",
      "campus": "sydney",
      "checkedOn": "2026-12-07",
      "intake": "2027",
      "deadlineNote": "Confirm the available intake and course-specific closing date with Sydney before applying.",
      "requirements": "Check the university course page for prerequisite degrees, credit for prior study, and English proficiency requirements.",
      "tuitionNote": "Check the university course page for the fee for your start year and fee status."
    }
  }'::jsonb),
  ('ae23c536-65f1-4e2c-ae86-6eaa7504f4c4', '3a208dec-5621-4920-8e3a-d919a0f907c4', '{
    "title": "MSc in Applied Computing",
    "degreeType": "MSc",
    "field": "Computer Science",
    "country": "Canada",
    "city": "Toronto",
    "durationMonths": 16,
    "deadline": "2026-12-01",
    "tags": ["Computer Science", "Data Science", "Research"],
    "description": "A professional graduate program combining eight months of advanced coursework with an eight-month applied research internship.",
    "catalog": {
      "url": "https://mscac.utoronto.ca/apply/",
      "campus": "toronto",
      "checkedOn": "2026-12-07",
      "intake": "Fall 2027",
      "deadlineNote": "The university reports that applications for Fall 2027 closed on 1 December 2026.",
      "requirements": "The published academic minimum is a standing equivalent to B+ in the final year. Consult the application page for degree and English proficiency requirements.",
      "tuitionNote": "Check the university registrar for tuition by session and fee status."
    }
  }'::jsonb);
