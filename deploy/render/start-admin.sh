#!/bin/sh
# Convert Render's DATABASE_URL (postgres://user:pass@host:port/db) to Spring's JDBC URL
if [ -n "$DATABASE_URL" ] && [ -z "$SPRING_DATASOURCE_URL" ]; then
  export SPRING_DATASOURCE_URL="jdbc:postgresql://${DATABASE_URL#*@}"
  export SPRING_DATASOURCE_USERNAME=$(echo "$DATABASE_URL" | sed -E 's|.*://([^:]+):.*|\1|')
  export SPRING_DATASOURCE_PASSWORD=$(echo "$DATABASE_URL" | sed -E 's|.*://[^:]+:([^@]+)@.*|\1|')
fi
exec java -jar /app/app.jar
