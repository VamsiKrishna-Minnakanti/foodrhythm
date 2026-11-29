REVOKE ALL ON TABLE public.mobile_auth_handoffs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.mobile_auth_handoffs TO service_role;