
# IP Address Filtering

<EnterpriseFeature />

Restrict which IP's can call the proxy endpoints.

```yaml
general_settings:
  allowed_ips: ["192.168.1.1"]
```

**Expected Response** (if IP not listed)

```bash
{
    "error": {
        "message": "Access forbidden: IP address not allowed.",
        "type": "auth_error",
        "param": "None",
        "code": 403
    }
}
```

## Behind a reverse proxy on the same host

The servers LiteLLM starts with (uvicorn and gunicorn) take the client address from `X-Forwarded-For` on connections from `127.0.0.1` unless the `FORWARDED_ALLOW_IPS` environment variable says otherwise. A reverse proxy on the same host needs this to pass the real client address, but it also means anything that connects from that host can choose the address `allowed_ips` sees.

When `allowed_ips` is set on the proxy or on a virtual key, `FORWARDED_ALLOW_IPS` is not set, and `general_settings.use_x_forwarded_for` is not `true`, each worker logs one warning that says this, the first time it checks a request against the list. Set `FORWARDED_ALLOW_IPS=127.0.0.1,::1` if a reverse proxy on the same host fronts LiteLLM, or set it to an empty value to trust no forwarder. Either value also silences the warning.

Set `FORWARDED_ALLOW_IPS` in the environment LiteLLM starts with, such as the shell, the container, or the pod spec. A value under `environment_variables` in the config file is applied after the server has started, so it changes nothing and the warning stays.

`FORWARDED_ALLOW_IPS=*` trusts `X-Forwarded-For` on every connection, so anything that can send LiteLLM a request can choose the address `allowed_ips` sees. With `allowed_ips` set and `general_settings.use_x_forwarded_for` not `true`, each worker logs one warning about this too. Set the variable to the addresses of the reverse proxies that front LiteLLM instead.

## Manage allowed IPs in the Admin UI

A proxy admin can add and delete addresses under **Admin Settings > Security Settings > Allowed IPs**. Deleting the last address removes `allowed_ips` from the stored settings, so every IP address can reach the proxy again, and the confirmation dialog warns about this before you delete. An empty list set by hand, `allowed_ips: []`, blocks every address, the Admin UI and the master key included.
