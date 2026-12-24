# Google Secret Manager

<EnterpriseFeature />

Support for [Google Secret Manager](https://cloud.google.com/security/products/secret-manager)

1. Save Google Secret Manager details in your environment

```shell 
GOOGLE_SECRET_MANAGER_PROJECT_ID="your-project-id-on-gcp" # example: adroit-crow-413218
```

Optional Params

```shell
export GOOGLE_SECRET_MANAGER_REFRESH_INTERVAL = ""            # (int) defaults to 86400
export GOOGLE_SECRET_MANAGER_ALWAYS_READ_SECRET_MANAGER = ""  # (str) set to "true" if you want to always read from google secret manager without using in memory caching. NOT RECOMMENDED in PROD
```

2. Add to proxy config.yaml 
```yaml
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      api_key: os.environ/OPENAI_API_KEY # this will be read from Google Secret Manager

general_settings:
  key_management_system: "google_secret_manager"
```

You can now test this by starting your proxy: 
```bash
litellm --config /path/to/config.yaml
```

[Quick Test Proxy](/docs/proxy/quick_start#using-litellm-proxy---curl-request-openai-package-langchain)

## Store virtual keys

<SinceVersion v="1.115.0" />

To store new LiteLLM virtual keys in Google Secret Manager, enable `store_virtual_keys` in the proxy's key management settings. Grant the proxy's Google identity permission to create secrets, add versions, and delete managed secrets in the configured project.

```yaml
general_settings:
  key_management_system: google_secret_manager
  key_management_settings:
    store_virtual_keys: true
```

LiteLLM creates the secret when it generates the virtual key, adds a version when it rotates the key, and deletes the secret when it deletes the key. Google Secret Manager uses flat IDs. LiteLLM replaces unsupported characters with hyphens and trims the prefix as needed to fit the ID limit. It appends a hyphen and the first 16 hexadecimal characters of the SHA-256 hash of the original name to every managed virtual-key secret ID, even if the name contains only supported characters.
