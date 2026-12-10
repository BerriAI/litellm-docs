import Image from '@theme/IdealImage';

# Secret Managers Overview

LiteLLM supports **reading secrets (eg. `OPENAI_API_KEY`)** and **writing secrets (eg. Virtual Keys)** from AWS Secret Manager, AWS KMS, Azure Key Vault, Google KMS, Google Secret Manager, HashiCorp Vault, and CyberArk Conjur.

AWS Secret Manager, AWS KMS V1, Azure Key Vault, Google KMS, and custom secret managers are available in open-source LiteLLM. AWS KMS V2, Google Secret Manager, HashiCorp Vault, and CyberArk Conjur require a LiteLLM Enterprise license.

## Supported Secret Managers

- [AWS Key Management Service](./aws_kms) (V1: open source; V2: Enterprise)
- [AWS Secret Manager](./aws_secret_manager)
- [Azure Key Vault](./azure_key_vault)
- [CyberArk Conjur](./cyberark) (Enterprise)
- [Google Secret Manager](./google_secret_manager) (Enterprise)
- [Google Key Management Service](./google_kms)
- [Hashicorp Vault](./hashicorp_vault) (Enterprise)

## All Secret Manager Settings

All settings related to secret management

```yaml
general_settings:
  key_management_system: "aws_secret_manager" # REQUIRED
  key_management_settings:  

    # Storing Virtual Keys Settings
    store_virtual_keys: true # OPTIONAL. Defaults to False, when True will store virtual keys in secret manager
    prefix_for_stored_virtual_keys: "litellm/" # OPTIONAL.I f set, this prefix will be used for stored virtual keys in the secret manager
    
    # Access Mode Settings
    access_mode: "write_only" # OPTIONAL. Literal["read_only", "write_only", "read_and_write"]. Defaults to "read_only"
    
    # Hosted Keys Settings
    hosted_keys: ["litellm_master_key"] # OPTIONAL. Specify which env keys you stored on AWS

    # K/V pairs in 1 AWS Secret Settings
    primary_secret_name: "litellm_secrets" # OPTIONAL. Read multiple keys from one JSON secret on AWS Secret Manager
```

## Team-Level Secret Manager Settings

Team-level secret manager settings let every team bring their own key-management configuration. These settings are used when creating virtual keys tied to the team.

Follow these steps to configure it:

1. **Create a team**  
   Open the Teams page and click `Create Team` to launch the modal.  

   <Image img={require('../../img/secret_manager_settings_create_team.png')} />

2. **Expand Additional Settings**  
   Use the `Additional Settings` toggle to reveal the advanced configuration panel.  
   
  <Image img={require('../../img/secret_manager_settings_additional_settings.png')} />

3. **Configure the Secret Manager**  
   In the `Secret Manager Settings` panel, paste the provider-specific JSON. Refer to each provider page (AWS, Azure, Google, Hashicorp, etc.) for the supported keys/values. JSON is required today, but we plan to add a more UI-friendly editor.  
   
   <Image img={require('../../img/secret_manager_settings.png')} />

4. **Create the team**  
   Review the inputs and click `Create Team` to save.  
   
   <Image img={require('../../img/secret_manager_settings_create_button.png')} />

Once saved, LiteLLM will use this configuration.
