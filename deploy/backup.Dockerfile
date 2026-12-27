FROM postgres:18.7-alpine
RUN apk add --no-cache rclone
COPY backup.sh /usr/local/bin/backup
RUN chmod +x /usr/local/bin/backup
# Every night at 2:30 in India (21:00 in the server's own time).
RUN echo '0 21 * * * /usr/local/bin/backup >/proc/1/fd/1 2>&1' > /etc/crontabs/root
CMD ["crond", "-f", "-l", "8"]
