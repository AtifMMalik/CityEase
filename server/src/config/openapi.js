export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CityEase Government Integration API',
    version: '1.0.0',
    description:
      'Scoped, rate-limited integration API for departments to sync reports, reply to citizens, publish alerts, operate Green Corridors, and register HMAC-signed webhooks.',
  },
  servers: [{ url: '/api/v1/gov', description: 'CityEase Gov API v1' }],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
        description: 'Department-scoped API key (prefix cpk_...)',
      },
    },
  },
  security: [{ ApiKeyAuth: [] }],
  paths: {
    '/reports': {
      get: {
        summary: 'List department-scoped reports',
        parameters: [
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['grievance', 'crime', 'bribery', 'garbage'] } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected'] } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 25 } },
        ],
        responses: { 200: { description: 'Paginated report list' }, 401: { description: 'Invalid API key' } },
      },
    },
    '/reports/{id}': {
      get: {
        summary: 'Get report detail with expiring signed media links',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Report object' }, 404: { description: 'Not found in department scope' } },
      },
    },
    '/reports/{id}/status': {
      patch: {
        summary: 'Update report status',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected'] },
                  note: { type: 'string' },
                  rejectionReason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Status updated' } },
      },
    },
    '/reports/{id}/messages': {
      post: {
        summary: 'Reply to citizen or post internal note',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['body'],
                properties: { body: { type: 'string' }, internal: { type: 'boolean' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Message created' } },
      },
    },
    '/alerts': {
      post: {
        summary: 'Publish power shutdown or civic alert',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'body'],
                properties: {
                  type: { type: 'string', enum: ['power', 'weather', 'corridor', 'civic'] },
                  severity: { type: 'string', enum: ['info', 'warning', 'emergency'] },
                  title: { type: 'string' },
                  body: { type: 'string' },
                  expiresAt: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Alert published' } },
      },
    },
    '/corridors': {
      post: {
        summary: 'Create a Green Corridor',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'origin', 'destination'],
                properties: {
                  name: { type: 'string' },
                  origin: { type: 'object', properties: { lat: { type: 'number' }, lng: { type: 'number' }, label: { type: 'string' } } },
                  destination: { type: 'object', properties: { lat: { type: 'number' }, lng: { type: 'number' }, label: { type: 'string' } } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Corridor created' } },
      },
    },
    '/corridors/{id}/location': {
      post: {
        summary: 'Push ambulance GPS location (speed in m/s)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['lat', 'lng'],
                properties: { lat: { type: 'number' }, lng: { type: 'number' }, speed: { type: 'number' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Ping processed & ahead users alerted' } },
      },
    },
    '/corridors/{id}': {
      patch: {
        summary: 'Start or end a corridor',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['active', 'ended'] } } },
            },
          },
        },
        responses: { 200: { description: 'Corridor updated' } },
      },
    },
    '/webhooks': {
      post: {
        summary: 'Register an HMAC-SHA256 webhook callback',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['url'],
                properties: {
                  url: { type: 'string', format: 'uri' },
                  secret: { type: 'string' },
                  events: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Webhook registered' } },
      },
    },
  },
};
