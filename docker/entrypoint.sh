#!/bin/sh
# start the folio studio server and nginx, and stop the container when one of them exits,
# so docker can restart it (see the restart policy of the container)
# note: tini sends the stop signals to all the processes of the group (tini -g in the Dockerfile)

# the server only listens in the internal port, nginx forwards the api requests to it
# note: arguments have precedence over env variables and the configuration file, so the
# port and the host can not be changed by the user
STUDIO_ARGS="--host 127.0.0.1 --port 3000"

# use the configuration file saved in the data volume, if it exists
if [ -z "$FOLIO_CONFIG" ] && [ -f /opt/folio/data/config.json ]; then
    STUDIO_ARGS="$STUDIO_ARGS --config /opt/folio/data/config.json"
fi

mkdir -p /tmp/nginx

node /opt/folio/studio.ts $STUDIO_ARGS &
STUDIO_PID=$!

nginx -e /dev/stderr -g "daemon off;" &
NGINX_PID=$!

# wait until one of the processes exits
while kill -0 "$STUDIO_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
    sleep 1
done

kill -TERM "$STUDIO_PID" "$NGINX_PID" 2>/dev/null
wait
exit 1
