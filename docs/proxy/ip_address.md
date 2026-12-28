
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

## Manage allowed IPs in the Admin UI

A proxy admin can add and delete addresses under **Admin Settings > Security Settings > Allowed IPs**. Deleting the last address removes `allowed_ips` from the stored settings, so every IP address can reach the proxy again, and the confirmation dialog warns about this before you delete. An empty list set by hand, `allowed_ips: []`, blocks every address, the Admin UI and the master key included.
