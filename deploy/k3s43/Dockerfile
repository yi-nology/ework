FROM nginx:alpine
COPY dist /usr/share/nginx/html
RUN chmod -R 755 /usr/share/nginx/html && chown -R nginx:nginx /usr/share/nginx/html
COPY deploy/k3s43/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.sh /docker-entrypoint.sh
COPY .build/linkchecker /usr/local/bin/linkchecker
RUN chmod +x /docker-entrypoint.sh /usr/local/bin/linkchecker
EXPOSE 80
ENTRYPOINT ["/docker-entrypoint.sh"]
