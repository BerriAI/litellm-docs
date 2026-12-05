---
title: Deploy Moyai on AWS
sidebar_label: AWS deployment
description: Choose EKS-hosted agent computers or EC2 with Lambda MicroVMs. Configure the services for an AWS-only target and check what has been verified.
---

Moyai supports two AWS deployment paths. Choose **EKS with isolated Kubernetes Jobs** when agent computers must run inside your cluster. Choose **EC2 with Lambda MicroVMs** for the Terraform quickstart. Modal is optional; neither fresh AWS path requires Modal credentials.

| Deployment | Application host | Agent computer | Installation |
| --- | --- | --- | --- |
| [EKS](#eks-with-kubernetes-computers) | Moyai roles in an EKS application Pod | One isolated Kubernetes Job per active computer | Signed Helm chart and EKS preset |
| [EC2 and Lambda](#ec2-with-lambda-microvm-computers) | Docker services on one EC2 host | AWS Lambda MicroVM | Terraform quickstart and source-built images |

:::note What the EKS release proves

The [Moyai v0.2.1 release](https://github.com/BerriAI/moyai/releases/tag/v0.2.1) passed live EKS execution and recovery checks using the exact signed Helm chart. Its published chart and images use GHCR, and the test used a real development model gateway. ECR-only distribution, AWS-only model routing and the complete installation topology still need qualification. The release notes also disclose incomplete broader application CI. {/* keep-version-note */}

:::

## EKS with Kubernetes computers

### AWS-only target architecture {#eks-architecture}

![AWS-only target with Moyai and isolated agent Jobs in separate EKS namespaces, AWS-hosted Temporal and LiteLLM, Bedrock inference, PostgreSQL, S3 and persistent installation state.](./aws-eks-infrastructure.svg)

[Open the full-size EKS architecture diagram](./aws-eks-infrastructure.svg)

This diagram describes a target where the application, agent computers, data and model inference stay on AWS. The chart installs the Moyai application and sandbox resources into an existing cluster. It does not provision the cluster, VPC, RDS, S3 bucket, Bedrock access, DNS or ingress controller.

The fresh-install chart places API, coordinator, broker and worker containers in **one application Pod**, with routing and activation containers. It is a single-instance deployment. Bundled PostgreSQL and Temporal are persistent development dependencies; they do not make the installation highly available.

### Choose the supporting services

These choices are configured at installation. They are not a per-conversation infrastructure picker.

| Component | AWS-only target | Configuration and alternatives |
| --- | --- | --- |
| Agent computers | EKS Jobs in a dedicated sandbox namespace | `kubernetesSandbox.enabled: true` generates `SANDBOX_PROVIDER=kubernetes` and installs RBAC, quota and network policy. Modal and Lambda remain separate [backend options](./architecture.md#computer-backends). |
| Application database | PostgreSQL on AWS, such as RDS, with verified TLS | Set `MOYAI_DATABASE_URL` in the existing `databaseSecret`. `postgresql.enabled` selects the chart's bundled development database. |
| Workflow service | Temporal hosted on AWS with durable persistence | Set `temporal.address`, `temporal.namespace` and `temporal.tls`. “External” means outside the chart, not necessarily outside AWS. `temporal.bundled` selects the development server; Temporal Cloud is another option. |
| Files and checkpoints | Private S3 with scoped workload permissions | Supply `OBJECT_STORAGE_*` settings through `runtimeSecret`. Kubernetes checkpoints use that bucket and a dedicated `kubernetesSandbox.checkpointPrefix`. They require conditional writes, SSE-S3 and SHA-256 checksums. |
| Installation state | Retained encrypted storage, such as EBS | Select `persistence.storageClass` or `persistence.existingClaim`. Preserve its signing/encryption keys as well as the database and objects. |
| Model inference | AWS-hosted LiteLLM routing to an enabled Bedrock model/profile | Set `LITELLM_API_BASE`, `LITELLM_API_KEY` and `AGENT_MODEL`. The gateway must expose a compatible Responses API. This route still needs qualification with the signed EKS deployment. |
| Ingress and identity | Authenticated HTTPS endpoints hosted on AWS | Configure `publicUrl`, optional `brokerUrl`, ingress and application authentication. The chart creates no ingress controller or DNS. Cloudflare is an optional integration. |
| Artifact distribution | A separately qualified ECR mirror and verification path | The published chart and both application/workspace images use GHCR. The signed preset pins those references. ECR is not an already-validated toggle in that release workflow; also account for proxy and enabled dependency images. |

Slack and other enabled integrations remain external services. Public package downloads, registry access and model routes also need review if the requirement excludes all non-AWS network traffic. EKS hosting alone does not establish an air-gapped deployment.

### EKS prerequisites

Use EKS 1.36 or later with Auto Mode and a working `isolated-sandbox` RuntimeClass in a supported AWS region. Enable network-policy enforcement before running untrusted tasks. Provide enough instance capacity and subnet IPs, a dedicated sandbox namespace, and a route from application workers to sandbox Pod IPs on TCP 8443. [Complete EKS prerequisites](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md#prerequisites)

Application and sandbox namespaces must differ. Guests receive neither Kubernetes service-account tokens nor database, model or storage credentials. Checkpoint access uses short-lived URLs scoped to individual objects. Private S3 endpoints or package mirrors can require explicit `kubernetesSandbox.extraEgress` rules.

Create the application namespace and existing `runtimeSecret` and `databaseSecret` before installation. Configure PostgreSQL, Temporal, private storage, a reachable model gateway, authenticated browser/broker routes and a suitable persistent-volume StorageClass. Keep credentials in Secrets, not Helm values.

### Install the signed chart

Follow the [release signature instructions](https://github.com/BerriAI/moyai/releases/tag/v0.2.1) and [Helm installation guide](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#install). Verify the exact chart and both image digests against the trusted publisher identity, OIDC issuer, source SHA and release annotations. These are keyless Cosign OCI signatures, not PGP `.prov` signatures for `helm --verify`.

Install the same verified local archive. Extract `moyai/files/eks-values.yaml` from it and apply that preset after installation-specific values:

```bash
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml \
  -f ./verified/eks-values.yaml \
  --wait --timeout 15m
```

The preset enables Kubernetes computers and pins matching application/workspace images. It does not configure the other services in the target diagram. An earlier values file cannot override its GHCR references to produce an ECR-only installation. A mirror needs preserved digests and signature/referrer artifacts, trusted verification, and working node pulls. `helm pull` followed by `helm push` alone does not carry Cosign signatures.

Existing populated installations need their supported maintenance or fleet rollout procedure. An image-changing `helm upgrade` does not migrate application data or convert old Modal/Lambda computers to Kubernetes.

### Execution and recovery evidence

The signed release ran a real-model task that created a file and installed a package. A replacement EKS Job restored both, including file permissions, an extended attribute, a hardlink and a symlink. The same conversation continued after an application restart. All three turns saved accepted S3 checkpoints with matching checksums and sizes. TLS and token rejection checks passed.

Qualification used Helm 3.20.0. The initial installation wait timed out while AWS held a negative DNS cache entry for the new broker hostname. Retrying the identical chart and values after DNS recovered succeeded. The release is not a claim of first-attempt installation success or full AWS-only qualification.

Checkpoint recovery preserves saved files and installed software, not live processes or RAM. Qualify the actual model route, registry pulls, network boundaries, database/Temporal services and recovery in the intended environment. Keep old images and credentials needed by existing computers.

## EC2 with Lambda MicroVM computers

This Terraform deployment runs Moyai, Temporal, and a LiteLLM gateway on one private EC2 host. The worker calls Bedrock through LiteLLM using the host's IAM role. It sends shell and file operations to Lambda MicroVMs. This is a single-host installation with no automatic application failover.

To give an agent on a CPU MicroVM access to a GPU, expose a separate GPU-backed Lambda function as an MCP tool. LiteLLM uses AWS SigV4 to call AgentCore Gateway. The user selects their LiteLLM connection in a private Moyai chat. [Set up and verify a GPU-backed tool](../../mcp_aws_sigv4.md#gpu-backed-lambda-tool)

### Infrastructure

![EC2 and Lambda deployment showing HTTPS ingress to EC2, Bedrock inference through LiteLLM, Lambda MicroVMs for tools, RDS for application data, S3 for files and checkpoints, and EBS for installation keys and Temporal.](./aws-infrastructure.svg)

[Open the full-size EC2 and Lambda infrastructure diagram](./aws-infrastructure.svg)

The browser reaches EC2 through an HTTPS load balancer. Operators reach the host through Systems Manager. RDS PostgreSQL stores application records. S3 stores saved files and workspace checkpoints. Encrypted EBS holds installation keys and Temporal's database. The MicroVM guest has no IAM execution role or model credentials.

### Before you start

Use an AWS region where your account can build images and launch **Lambda MicroVMs**. You also need an enabled Bedrock model or inference profile, an existing public Route 53 hosted zone, an unused hostname, and permission to provision the stack and run SSM commands. The stack incurs charges for the host, networking, and storage even when no task is running.

Install Git, the AWS CLI, Terraform 1.9 or newer but below 2.0, Docker with an AMD64 Buildx builder, and [uv](https://docs.astral.sh/uv/). The source build requires Python 3.13, Node.js 22 or newer, and Rust 1.88 or newer. {/* keep-python-version */}

### 1. Provision the infrastructure

```bash
git clone https://github.com/BerriAI/moyai.git
cd moyai
uv sync --frozen
aws sts get-caller-identity
cp deploy/aws/terraform.tfvars.example deploy/aws/terraform.tfvars
```

Confirm the intended AWS account. Set the resource name, region, hostname, Route 53 zone, Bedrock model ID, and allowed inference ARNs in `deploy/aws/terraform.tfvars`. A cross-region inference profile needs both its own ARN and the destination model ARNs. Leave `moyai_image` unset for the first apply. For a retained installation, configure encrypted remote Terraform state and locking first.

```bash
terraform -chdir=deploy/aws init
terraform -chdir=deploy/aws plan -out=installation.tfplan
terraform -chdir=deploy/aws apply installation.tfplan
```

### 2. Build and pin the application image

Use the same checkout for the image and deployment scripts. From the repository root, publish the image to the ECR repository that Terraform created.

```bash
MOYAI_REPOSITORY=$(terraform -chdir=deploy/aws output -raw application_repository)
MOYAI_REVISION=$(git rev-parse HEAD)
MOYAI_REGION=$(terraform -chdir=deploy/aws output -json quickstart | python3 -c 'import json,sys; print(json.load(sys.stdin)["region"])')

aws ecr get-login-password --region "$MOYAI_REGION" |
  docker login --username AWS --password-stdin "${MOYAI_REPOSITORY%%/*}"
docker buildx build --platform linux/amd64 \
  --build-arg MOYAI_BUILD_SHA="$MOYAI_REVISION" \
  --tag "$MOYAI_REPOSITORY:$MOYAI_REVISION" --push .
docker logout "${MOYAI_REPOSITORY%%/*}"

aws ecr describe-images --region "$MOYAI_REGION" \
  --repository-name "${MOYAI_REPOSITORY#*/}" \
  --image-ids "imageTag=$MOYAI_REVISION" \
  --query 'imageDetails[0].imageDigest' --output text
```

Set `moyai_image` in `terraform.tfvars` to the repository URL followed by `@` and the returned `sha256:` digest. Apply the updated configuration.

```bash
terraform -chdir=deploy/aws plan -out=application.tfplan
terraform -chdir=deploy/aws apply application.tfplan
```

### 3. Install and sign in

Generate the installation credentials in Secrets Manager, build the ARM64 guest image, and install the services on EC2. The first command below sets up a browser-only installation. To enable Slack at installation, supply the [Slack settings](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#2-initialize-credentials-outside-terraform) at this step.

```bash
uv run python deploy/aws/quickstart.py secrets
uv run python deploy/aws/quickstart.py image
uv run python deploy/aws/quickstart.py install
uv run python deploy/aws/quickstart.py status
terraform -chdir=deploy/aws output -raw app_url
```

Once `status` reports successful installation, open `app_url`. Sign in as `admin` using `WORKSPACE_PASSWORD` from the installation's runtime secret in Secrets Manager. To find the secret, run `terraform -chdir=deploy/aws output -raw runtime_secret_arn`.

### 4. Verify execution and recovery

[Run the file task](./setup.md#check-the-model-connection) and download the result. After the session's VM becomes idle and suspends, ask Moyai to read the file in the same conversation. The same VM can resume with memory and processes intact until its lifetime expires.

After expiry, a replacement VM restores the last accepted S3 filesystem checkpoint. Keep the referenced guest image versions and use S3-managed encryption (SSE-S3) for checkpoints. To qualify a deployment, test both suspend/resume and recovery after expiry. [MicroVM recovery checks](https://github.com/BerriAI/moyai/blob/main/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance)

For changes to an existing installation, follow the [maintenance procedure](https://github.com/BerriAI/moyai/blob/main/deploy/docker/README.md#maintenance-upgrades). To remove a trial, follow the [AWS teardown guide](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#operations-upgrades-and-teardown) for retained buckets, guest images, ECR images, and backups.
