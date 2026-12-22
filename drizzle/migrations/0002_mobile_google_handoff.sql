CREATE TABLE public.mobile_auth_handoffs (
 code_hash text PRIMARY KEY,
 user_id uuid NOT NULL,
 challenge text NOT NULL,
 ciphertext text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now() + interval '120 seconds')
);
GRANT ALL ON public.mobile_auth_handoffs TO service_role;
ALTER TABLE public.mobile_auth_handoffs ENABLE ROW LEVEL SECURITY;
CREATE INDEX mobile_auth_handoffs_expiry ON public.mobile_auth_handoffs(expires_at);
CREATE INDEX mobile_auth_handoffs_owner ON public.mobile_auth_handoffs(user_id, created_at);
CREATE FUNCTION public.issue_mobile_auth_handoff(p_code_hash text, p_challenge text, p_ciphertext text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE n integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'unauthorized'; END IF;
 IF p_code_hash !~ '^[A-Za-z0-9_-]{43}$' OR p_challenge !~ '^[A-Za-z0-9_-]{43}$' OR length(p_ciphertext) NOT BETWEEN 40 AND 24000 THEN RAISE EXCEPTION 'invalid_handoff'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
 DELETE FROM public.mobile_auth_handoffs WHERE expires_at <= now();
 SELECT count(*) INTO n FROM public.mobile_auth_handoffs WHERE user_id = auth.uid();
 IF n >= 5 THEN RAISE EXCEPTION 'handoff_rate_limited'; END IF;
 INSERT INTO public.mobile_auth_handoffs(code_hash,user_id,challenge,ciphertext) VALUES(p_code_hash,auth.uid(),p_challenge,p_ciphertext);
 RETURN 120;
END $$;
REVOKE ALL ON FUNCTION public.issue_mobile_auth_handoff(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_mobile_auth_handoff(text,text,text) TO authenticated;
CREATE FUNCTION public.redeem_mobile_auth_handoff(p_code text, p_verifier text)
RETURNS TABLE(ciphertext text, user_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE h text; c text;
BEGIN
 IF p_code !~ '^[A-Za-z0-9_-]{43}$' OR p_verifier !~ '^[A-Za-z0-9._~-]{43,128}$' THEN RETURN; END IF;
 h := translate(rtrim(encode(sha256(convert_to(p_code,'UTF8')),'base64'),'='),'+/','-_');
 c := translate(rtrim(encode(sha256(convert_to(p_verifier,'UTF8')),'base64'),'='),'+/','-_');
 RETURN QUERY DELETE FROM public.mobile_auth_handoffs t WHERE t.code_hash = h AND t.challenge = c AND t.expires_at > now() RETURNING t.ciphertext, t.user_id;
END $$;
REVOKE ALL ON FUNCTION public.redeem_mobile_auth_handoff(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_mobile_auth_handoff(text,text) TO anon, authenticated;
COMMENT ON TABLE public.mobile_auth_handoffs IS 'Encrypted 120-second session escrow. No direct browser access; narrowly scoped RPCs issue as auth.uid() and atomically redeem with code + S256 verifier. Expired rows purged on issuance.';