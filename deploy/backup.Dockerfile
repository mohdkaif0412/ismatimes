FROM postgres:18.7-alpine
RUN apk add --no-cache rclone
COPY backup.sh /usr/local/bin/backup
RUN chmod +x /usr/local/bin/backup
# The database every hour, and with the photos every night at 2:30 in India (21:00 in the server's time).
RUN printf '%s\n' \
  '0 0-20,22,23 * * * /usr/local/bin/backup hourly >/proc/1/fd/1 2>&1' \
  '0 21 * * * /usr/local/bin/backup nightly >/proc/1/fd/1 2>&1' > /etc/crontabs/root
CMD ["crond", "-f", "-l", "8"]
