
FROM ubuntu@sha256:e6173d4dc55e76b87c4af8db8821b1feae4146dd47341e4d431118c7dd060a74

ENV DEBIAN_FRONTEND=noninteractive

# Install the necessary packages
RUN apt-get update && \
    apt-get -y upgrade && \
    apt-get install -y isc-dhcp-client \
    ntp \
    coreutils \
    dnsutils \
    netcat-openbsd \
    arping \
    socat \
    wsdd2 && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

COPY entrypoint.sh /entrypoint.sh

RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]