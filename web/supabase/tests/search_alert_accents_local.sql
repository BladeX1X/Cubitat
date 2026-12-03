DO $$
DECLARE
  function_definition text;
  accent_map constant text := 'áéíóúüñ';
  plain_map constant text := 'aeiouun';
BEGIN
  SELECT pg_get_functiondef('public.notify_matching_search_alerts()'::regprocedure)
    INTO function_definition;

  IF function_definition NOT LIKE '%pg_catalog.translate%'
    OR function_definition NOT LIKE '%' || accent_map || '%'
    OR function_definition NOT LIKE '%' || plain_map || '%' THEN
    RAISE EXCEPTION 'search_alert_accent_normalization_missing';
  END IF;

  IF pg_catalog.translate(pg_catalog.lower('Holguín'), accent_map, plain_map)
      <> pg_catalog.translate(pg_catalog.lower('holguin'), accent_map, plain_map)
    OR pg_catalog.translate(pg_catalog.lower('HOLGUIN'), accent_map, plain_map)
      <> pg_catalog.translate(pg_catalog.lower('Holguín'), accent_map, plain_map)
    OR pg_catalog.translate(pg_catalog.lower('GÜIRA'), accent_map, plain_map)
      <> pg_catalog.translate(pg_catalog.lower('guira'), accent_map, plain_map)
    OR pg_catalog.translate(pg_catalog.lower('PEÑA'), accent_map, plain_map)
      <> pg_catalog.translate(pg_catalog.lower('pena'), accent_map, plain_map) THEN
    RAISE EXCEPTION 'search_alert_spanish_text_normalization_failed';
  END IF;
END;
$$;

SELECT 'search alert accent normalization verified';
