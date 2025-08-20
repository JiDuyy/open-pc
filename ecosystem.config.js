module.exports = {
    apps: [{
        name: 'open-pc-server',
        script: 'server.js',
        cwd: __dirname,
        instances: 1,
        exec_mode: 'fork',
        watch: false,
        autorestart: true,
        max_memory_restart: '256M',
        time: true,
        env: {
            NODE_ENV: 'development',
            PORT: 3003,
        },
        env_production: {
            NODE_ENV: 'production',
            PORT: 3003,
        },
    }, ],
};