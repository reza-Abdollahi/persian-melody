FROM mcr.microsoft.com/devcontainers/javascript-node:4-22-bookworm

RUN apt-get update \
	&& apt-get install -y --no-install-recommends curl unzip \
	&& arch="$(dpkg --print-architecture)" \
	&& case "$arch" in \
		amd64) aws_cli_arch="x86_64" ;; \
		arm64) aws_cli_arch="aarch64" ;; \
		*) echo "Unsupported architecture: $arch" >&2; exit 1 ;; \
	esac \
	&& curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-${aws_cli_arch}.zip" -o "/tmp/awscliv2.zip" \
	&& unzip -q /tmp/awscliv2.zip -d /tmp \
	&& /tmp/aws/install \
	&& rm -rf /tmp/aws /tmp/awscliv2.zip \
	&& apt-get clean \
	&& rm -rf /var/lib/apt/lists/*
