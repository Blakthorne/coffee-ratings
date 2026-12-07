# The nightly backup job: sqlite3, age and rclone, run on a schedule by supercronic.
FROM alpine:3.23
RUN apk add --no-cache sqlite age rclone rsync tar coreutils supercronic tzdata
COPY backup.sh /usr/local/bin/dialed-backup
COPY crontab /etc/dialed/crontab
RUN chmod 755 /usr/local/bin/dialed-backup && touch /etc/rclone.conf
# The remote is configured entirely through RCLONE_CONFIG_* variables in backup.env.
ENV RCLONE_CONFIG=/etc/rclone.conf
USER 1000:1000
CMD ["supercronic", "-passthrough-logs", "/etc/dialed/crontab"]
