import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# UI - Custom Root Path 

Use this when you want to serve LiteLLM on a custom base url path like `https://localhost:4000/api/v1`

<SinceVersion v="1.72.3" />

The proxy rewrites the UI files at startup to use the custom path, so the UI directory must be writable. Before v1.111.0, the `litellm-non_root` image used `/var/lib/litellm/ui` by default; the standard image used its packaged UI directory. The v1.111.0 consolidation moved the writable UI default to the [standard image](./docker_quick_start.md#non-root-docker-image). On a read-only root filesystem, point `LITELLM_UI_PATH` at a writable volume (e.g. a Kubernetes `emptyDir`), otherwise the proxy logs `Cannot apply server_root_path replacements` and the UI assets fail to load under the custom path

## Usage

### 1. Set `SERVER_ROOT_PATH` in your .env

Set `SERVER_ROOT_PATH` in your .env and this will be set as your server root path

```
export SERVER_ROOT_PATH="/api/v1"
```

### 2. Run the Proxy

```shell
litellm proxy --config /path/to/config.yaml
```

After running the proxy you can access it on `http://0.0.0.0:4000/api/v1/` (since we set `SERVER_ROOT_PATH="/api/v1"`)

### 3. Verify Running on correct path

<Image img={require('../../img/custom_root_path.png')} />

**That's it**, that's all you need to run the proxy on a custom root path


## Demo

[Here's a demo video](https://drive.google.com/file/d/1zqAxI0lmzNp7IJH1dxlLuKqX2xi3F_R3/view?usp=sharing) of running the proxy on a custom root path