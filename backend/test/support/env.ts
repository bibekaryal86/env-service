Object.assign(process.env, {
  DOTENV_CONFIG_PATH: 'none', // the tests must not depend on the local .env
  ENV_PORT: '7801',
  NODE_ENV: 'production',
  AUTH_API_BASE_URL: 'https://auth.example.test',
  VITE_ENVSVC_APPID: '1',
  ENVSVC_BASIC_USER: 'consumer-user',
  ENVSVC_BASIC_PWD: 'consumer-password',
  CORS_ORIGINS: '',
  CORS_HEADERS: 'authorization,content-type',
  CORS_METHODS: 'GET,POST,PUT,DELETE',
  MONGO_URI: 'mongodb://127.0.0.1:1',
  MONGO_DB: 'test_db',
  LOG_LEVEL: 'silent',
  SECRET_KEY: 'test-secret-key',
  SECRET_LENGTH: '16',
  SECRET_ALGO1: 'AES',
})
