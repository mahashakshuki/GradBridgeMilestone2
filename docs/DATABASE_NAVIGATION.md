# Database navigation in pgAdmin

## Open the GradBridge tables

1. Connect to your local PostgreSQL server on port `5433`.
2. In the pgAdmin sidebar, expand **Databases → gradbridge_db → Schemas → gradbridge → Tables**.
3. Right-click **Schemas** and select **Refresh** if you do not see `gradbridge`.
4. Right-click a table and choose **View/Edit Data → All Rows** to browse it. To use the queries below, open **Query Tool** for `gradbridge_db`, paste a query, and press **F5**. Results appear in **Data Output**.

The app stores accounts in `gradbridge.users`, profiles in `gradbridge.student_profiles`, and listings in `gradbridge.programs`. Profile and program fields are stored in a JSON `details` column. These read-only queries display the fields as separate columns and omit password hashes.

## View and search users

Run the query as written to list all accounts. Replace the empty string in `search` with a partial name, email, or school name. Uncomment the role filter to show only school accounts. Use `'student'` to show only students.

```sql
WITH filter AS (SELECT ''::text AS search)
SELECT
    u.id,
    u.name,
    u.email,
    u.role,
    u.school_name
FROM gradbridge.users AS u
CROSS JOIN filter AS f
WHERE concat_ws(' ', u.name, u.email, u.school_name)
      ILIKE '%' || f.search || '%'
-- AND u.role = 'school'
ORDER BY u.name, u.id;
```

## View saved student profiles

Each row represents a student who has saved their profile. To find one student, uncomment the email filter and replace the example address.

```sql
SELECT
    u.name AS student_name,
    u.email,
    p.details->>'major' AS major,
    (p.details->>'gpa')::numeric AS gpa,
    (p.details->>'ielts')::numeric AS ielts,
    (p.details->>'toefl')::numeric AS toefl,
    p.details->>'interests' AS interests,
    p.details->>'preferredCountries' AS preferred_countries,
    (p.details->>'budget')::numeric AS budget_usd
FROM gradbridge.student_profiles AS p
JOIN gradbridge.users AS u ON u.id = p.student_id
-- WHERE u.email = 'student@example.com'
ORDER BY u.name, u.id;
```

## View and search published programs

Run the query as written to list all published programs. Replace the empty string in `search` with part of a title, field, country, or school name. Uncomment the email filter and enter the school account's email to show only that school's listings.

```sql
WITH filter AS (SELECT ''::text AS search)
SELECT
    p.id,
    u.school_name,
    p.details->>'title' AS program_title,
    p.details->>'field' AS field,
    p.details->>'country' AS country,
    (p.details->>'tuition')::numeric AS annual_tuition_usd,
    p.details->>'deadline' AS deadline
FROM gradbridge.programs AS p
JOIN gradbridge.users AS u ON u.id = p.school_id
CROSS JOIN filter AS f
WHERE p.archived_at IS NULL
  AND concat_ws(' ', u.school_name, p.details->>'title',
                p.details->>'field', p.details->>'country')
      ILIKE '%' || f.search || '%'
-- AND u.email = 'school@example.com'
ORDER BY program_title, p.id;
```
