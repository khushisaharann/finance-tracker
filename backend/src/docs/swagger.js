const bearer = [{ bearerAuth: [] }];
const errorResponse = { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
const json = (schema) => ({ 'application/json': { schema } });
const txBody = {
  required: true,
  content: json({
    type: 'object',
    required: ['type', 'amount', 'categoryId', 'date'],
    properties: {
      type: { type: 'string', enum: ['income', 'expense'] },
      amount: { type: 'number', example: 45.5 },
      categoryId: { type: 'integer', example: 1 },
      description: { type: 'string', example: 'Lunch' },
      date: { type: 'string', format: 'date', example: '2026-03-14' },
    },
  }),
};
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Personal Finance Tracker API',
    version: '1.0.0',
    description: 'Manage income and expense transactions and view analytics. Send the JWT as `Authorization: Bearer <token>`.',
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Auth' },
    { name: 'Transactions' },
    { name: 'Analytics' },
    { name: 'Categories' },
    { name: 'Users' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string' },
          role: { type: 'string', enum: ['admin', 'user', 'read-only'] },
        },
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user (role is always "user")',
        description: 'Rate limited: 5 requests per 15 minutes.',
        requestBody: { required: true, content: json({ type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', minLength: 8 } } }) },
        responses: { 201: { description: 'Created', content: json({ type: 'object', properties: { token: { type: 'string' }, user: { $ref: '#/components/schemas/User' } } }) }, 400: errorResponse, 409: errorResponse, 429: errorResponse },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        description: 'Rate limited: 5 requests per 15 minutes.',
        requestBody: { required: true, content: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } }) },
        responses: { 200: { description: 'OK', content: json({ type: 'object', properties: { token: { type: 'string' }, user: { $ref: '#/components/schemas/User' } } }) }, 401: errorResponse, 429: errorResponse },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the logged-in user',
        security: bearer,
        responses: { 200: { description: 'OK', content: json({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) }, 401: errorResponse },
      },
    },
    '/transactions': {
      get: {
        tags: ['Transactions'],
        summary: 'List transactions with search, filters and pagination',
        description: 'All roles. Admin sees every user\'s transactions; other roles see their own. Rate limited: 100 requests per hour.',
        security: bearer,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Matches the description' },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } },
          { name: 'categoryId', in: 'query', schema: { type: 'integer' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: 'OK' }, 401: errorResponse, 429: errorResponse },
      },
      post: {
        tags: ['Transactions'],
        summary: 'Create a transaction',
        description: 'Roles: admin, user. Rate limited: 100 requests per hour.',
        security: bearer,
        requestBody: txBody,
        responses: { 201: { description: 'Created' }, 400: errorResponse, 403: errorResponse },
      },
    },
    '/transactions/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Transactions'],
        summary: 'Get transaction details',
        description: 'All roles (own data only, unless admin).',
        security: bearer,
        responses: { 200: { description: 'OK' }, 404: errorResponse },
      },
      put: {
        tags: ['Transactions'],
        summary: 'Update a transaction',
        description: 'Roles: admin, user (own data, unless admin).',
        security: bearer,
        requestBody: txBody,
        responses: { 200: { description: 'OK' }, 400: errorResponse, 403: errorResponse, 404: errorResponse },
      },
      delete: {
        tags: ['Transactions'],
        summary: 'Delete a transaction',
        description: 'Roles: admin, user (own data, unless admin).',
        security: bearer,
        responses: { 200: { description: 'OK' }, 403: errorResponse, 404: errorResponse },
      },
    },
    '/analytics': {
      get: {
        tags: ['Analytics'],
        summary: 'Monthly totals and category breakdown for a year',
        description: 'All roles. Cached for 15 minutes. Rate limited: 50 requests per hour.',
        security: bearer,
        parameters: [{ name: 'year', in: 'query', schema: { type: 'integer', example: 2026 } }],
        responses: {
          200: {
            description: 'OK',
            content: json({
              type: 'object',
              properties: {
                year: { type: 'integer' },
                cached: { type: 'boolean' },
                monthly: { type: 'array', items: { type: 'object', properties: { month: { type: 'integer' }, income: { type: 'number' }, expense: { type: 'number' } } } },
                byCategory: { type: 'array', items: { type: 'object', properties: { category: { type: 'string' }, total: { type: 'number' } } } },
              },
            }),
          },
          401: errorResponse,
          429: errorResponse,
        },
      },
    },
    '/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List categories',
        description: 'All roles. Cached for 1 hour.',
        security: bearer,
        responses: { 200: { description: 'OK' }, 401: errorResponse },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'List all users',
        description: 'Admin only.',
        security: bearer,
        responses: { 200: { description: 'OK' }, 403: errorResponse },
      },
    },
    '/users/{id}/role': {
      parameters: [idParam],
      patch: {
        tags: ['Users'],
        summary: 'Change a user\'s role',
        description: 'Admin only.',
        security: bearer,
        requestBody: { required: true, content: json({ type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['admin', 'user', 'read-only'] } } }) },
        responses: { 200: { description: 'OK' }, 400: errorResponse, 403: errorResponse, 404: errorResponse },
      },
    },
  },
};
