---
title: Manage LiteLLM with the Terraform provider
sidebar_label: Terraform
description: Use the LiteLLM Terraform provider to manage teams, virtual keys, models, and other resources on an existing gateway.
---

# Manage LiteLLM with the Terraform provider

{/* keep-version-note */}

The LiteLLM Terraform provider manages teams, virtual keys, models, and other resources through a running gateway's API. Use it after you deploy the gateway. To create cloud infrastructure, see the [Terraform deployment guide](../deploy/terraform.md).

## Configure the provider

Declare the provider in `main.tf`:

```hcl title="main.tf"
terraform {
  required_providers {
    litellm = {
      source  = "BerriAI/litellm"
      version = "1.104.9" # Example: replace with your gateway's version.
    }
  }
}

provider "litellm" {}
```

Provider releases follow LiteLLM versions. Pin the provider to the version your gateway runs. See the [provider version guidance](https://github.com/BerriAI/litellm/tree/main/litellm/deploy/terraform/provider#versioning) and [published versions](https://registry.terraform.io/providers/BerriAI/litellm/latest).

Set the gateway URL and a LiteLLM API key with permission to manage your resources. The provider reads both values from environment variables. Load the key from your CI secret store to keep it out of your Terraform files.

```bash
export LITELLM_API_BASE="https://llm.example.com"
export LITELLM_API_KEY="<your-management-api-key>"
```

Connect the gateway to its database. Make sure the machine that runs Terraform can reach the gateway.

## Use an identity provider token {#identity-provider-token}

<EnterpriseFeature feature="JWT-based Auth" />

If your security policy does not allow a long-lived key in CI, give Terraform a short-lived access token from your identity provider. The provider sends `LITELLM_API_KEY` to the gateway unchanged, so the variable can hold a JWT that your gateway accepts. The steps below use a Microsoft Entra ID service principal.

1. Follow [Identity provider setup](../token_auth.md) to connect your Entra tenant. Decode one access token for the service principal and copy its `iss` and `aud` values exactly into the issuer and audience settings. Then map the token's `oid` claim to the LiteLLM user ID:

   ```yaml title="config.yaml"
   general_settings:
     enable_jwt_auth: true
     litellm_jwtauth:
       user_id_jwt_field: oid
   ```

2. In Entra, open **Enterprise applications**, select the application, and copy its **Object ID**. The Object ID under **App registrations** and the Application (client) ID are different values and do not match the token's `oid` claim.

3. Create a LiteLLM user with that Object ID. Run this once with an existing proxy admin's key:

   ```bash
   curl -X POST "$LITELLM_API_BASE/user/new" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
       "user_id": "<service-principal-object-id>",
       "user_role": "proxy_admin",
       "auto_create_key": false
     }'
   ```

   The `proxy_admin` role can manage every resource on the gateway, so use a service principal that only this pipeline uses. For a pipeline that only reads models, use `proxy_admin_viewer`.

4. Request a token and run Terraform:

   ```bash
   export LITELLM_API_KEY=$(curl -s "https://login.microsoftonline.com/$TENANT_ID/oauth2/v2.0/token" \
     -d grant_type=client_credentials \
     -d client_id="$CLIENT_ID" \
     --data-urlencode client_secret="$CLIENT_SECRET" \
     --data-urlencode scope="$CLIENT_ID/.default" | jq -r .access_token)

   terraform plan
   ```

   This example uses one application as both the service principal and the audience. If LiteLLM has its own application in Entra, request that application's scope instead. Tokens expire, so request a new one at the start of each run.

If Terraform returns `401` with `User doesn't exist in db`, the token is valid but no LiteLLM user has its `oid` value. Check the Object ID from step 2. For signature, issuer, or audience errors, see [JWT troubleshooting](../jwt_auth_reference.md#troubleshooting).

## Create a team

Add this resource to `main.tf` to create a team named `development-team`.

```hcl
resource "litellm_team" "development" {
  team_alias = "development-team"
}
```

Install the provider, review the proposed change, and apply it:

```bash
terraform init
terraform plan
terraform apply
```

The team appears in the Admin UI under **Teams**. Change the resource in Terraform to update its configuration. See the [team resource reference](https://registry.terraform.io/providers/BerriAI/litellm/latest/docs/resources/team) to set model access, budgets, rate limits, and permissions.

## Manage an existing team

Add a matching resource block, then import the team's ID from LiteLLM:

```bash
terraform import litellm_team.development '<team-id>'
terraform plan
```

Use the team ID, which can differ from its display name. Review the plan and update your configuration before the next apply.

The [provider reference](https://registry.terraform.io/providers/BerriAI/litellm/latest/docs) lists supported resources and data sources, including virtual keys, models, users, and MCP servers. Find the provider source and development instructions in [BerriAI/litellm](https://github.com/BerriAI/litellm/tree/main/litellm/deploy/terraform/provider).
