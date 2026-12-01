export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Deep Learning Lab API',
    version: '2.0.0',
    description:
      'External Data Ingest API, js-pytorch Model Training & Graph Builder API, Model Export (.pt / .onnx), and Deployed Vision Inference API.',
  },
  servers: [
    {
      url: '/',
      description: 'Current Deep Learning Lab Instance',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'User session token from /api/auth/login or /api/auth/register',
      },
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
        description: 'External system API Key created in Deep Learning Lab -> API Keys',
      },
    },
    schemas: {
      BoundingBox: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string', example: 'car' },
          bbox: {
            type: 'array',
            items: { type: 'number' },
            minItems: 4,
            maxItems: 4,
            example: [0.15, 0.22, 0.4, 0.35],
            description: 'Normalized [x, y, width, height] in 0..1 range',
          },
        },
      },
      IngestDatasetRequest: {
        type: 'object',
        required: ['name', 'taskType'],
        properties: {
          name: { type: 'string', example: 'mnist-production-feed' },
          taskType: {
            type: 'string',
            enum: ['classification', 'object_detection', 'segmentation'],
          },
          description: { type: 'string' },
          classes: {
            type: 'array',
            items: { type: 'string' },
            example: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
          },
          imageWidth: { type: 'integer', example: 28 },
          imageHeight: { type: 'integer', example: 28 },
          channels: { type: 'integer', example: 1 },
        },
      },
      IngestRecordsRequest: {
        type: 'object',
        required: ['datasetId', 'records'],
        properties: {
          datasetId: { type: 'string', format: 'uuid' },
          records: {
            type: 'array',
            items: {
              type: 'object',
              required: ['filename', 'imageData', 'label'],
              properties: {
                externalId: { type: 'string', example: 'cam01_frame_0042' },
                filename: { type: 'string', example: 'digit_3_001.png' },
                imageData: {
                  type: 'string',
                  example: 'data:image/png;base64,iVBORw0KGgo...',
                },
                width: { type: 'integer', example: 28 },
                height: { type: 'integer', example: 28 },
                channels: { type: 'integer', example: 1 },
                label: { type: 'string', example: '3' },
                labelIndex: { type: 'integer', example: 3 },
                split: { type: 'string', enum: ['train', 'val', 'test'] },
                annotations: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/BoundingBox' },
                },
                metadata: { type: 'object' },
              },
            },
          },
        },
      },
      PredictRequest: {
        type: 'object',
        required: ['imageData'],
        properties: {
          imageData: {
            type: 'string',
            description: 'Base64 PNG data URI (data:image/png;base64,...)',
          },
        },
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['User Authentication'],
        summary: 'Register a new Deep Learning Lab user account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'email', 'password'],
                properties: {
                  username: { type: 'string', example: 'mandeep2' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Account created with JWT Bearer token' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['User Authentication'],
        summary: 'Authenticate user and obtain Bearer token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated user + Bearer token' },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/api/v1/ingest/datasets': {
      post: {
        tags: ['External Ingest API (API Key Auth)'],
        summary: 'Create or resolve an external CV dataset container',
        security: [{ ApiKeyAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/IngestDatasetRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Dataset ready for record ingestion' },
          401: { description: 'Missing API Key' },
          403: { description: 'Invalid or revoked API Key' },
        },
      },
    },
    '/api/v1/ingest/records': {
      post: {
        tags: ['External Ingest API (API Key Auth)'],
        summary: 'Ingest batch of labeled/annotated vision images with real-time Socket.IO sync',
        security: [{ ApiKeyAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/IngestRecordsRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Records persisted to PostgreSQL and broadcast via Socket.IO' },
        },
      },
    },
    '/api/v1/ingest/datasets/{id}/stats': {
      get: {
        tags: ['External Ingest API (API Key Auth)'],
        summary: 'Retrieve ingested record counts and split distribution',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          200: { description: 'Dataset ingestion statistics' },
        },
      },
    },
    '/api/projects': {
      get: {
        tags: ['Projects & Model Graph'],
        summary: 'List user projects and sample CV templates',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Project list' } },
      },
      post: {
        tags: ['Projects & Model Graph'],
        summary: 'Create a new CV project',
        security: [{ BearerAuth: [] }],
        responses: { 201: { description: 'Created project' } },
      },
    },
    '/api/projects/{id}/train': {
      post: {
        tags: ['Training & Cross Validation'],
        summary: 'Launch js-pytorch training job with real-time Socket.IO telemetry',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 202: { description: 'Training job started' } },
      },
    },
    '/api/training-runs/{id}/export/pt': {
      get: {
        tags: ['Model Export & SDK'],
        summary: 'Download trained model weights in .pt archive format',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Binary .pt model file' } },
      },
    },
    '/api/training-runs/{id}/export/onnx': {
      get: {
        tags: ['Model Export & SDK'],
        summary: 'Download trained model graph & weights in binary .onnx protobuf format',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Binary .onnx model file' } },
      },
    },
    '/api/v1/models/{serviceName}/predict': {
      post: {
        tags: ['Deployed Inference API'],
        summary: 'Run real-time computer vision inference against a deployed model service',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        parameters: [
          { name: 'serviceName', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PredictRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Prediction probabilities / bounding boxes & latency' },
          404: { description: 'Deployment not found or deactivated' },
        },
      },
    },
    '/api/analytics/logs': {
      get: {
        tags: ['Inference & Ingest Analytics'],
        summary: 'Fetch API inference and ingest logs plus latency analytics',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Log records and aggregate metrics' } },
      },
    },
    '/api/storage/objects': {
      get: {
        tags: ['RustFS Object Storage'],
        summary: 'List user dataset images, trained models (.pt/.onnx), reports, and uploaded files in RustFS',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'RustFS storage summary and object list' } },
      },
    },
    '/api/datasets/{id}/records/bulk-upload': {
      post: {
        tags: ['RustFS Object Storage'],
        summary: 'Bulk upload multiple labeled dataset images directly into RustFS and PostgreSQL',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['records'],
                properties: {
                  records: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['filename', 'imageData'],
                      properties: {
                        filename: { type: 'string', example: 'sample_01.png' },
                        imageData: { type: 'string', example: 'data:image/png;base64,...' },
                        label: { type: 'string', example: 'defect' },
                        split: { type: 'string', enum: ['train', 'val', 'test'] },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Bulk records persisted to RustFS and PostgreSQL' } },
      },
    },
    '/api/storage/upload': {
      post: {
        tags: ['RustFS Object Storage'],
        summary: 'Upload a custom artifact or file into RustFS object storage',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['filename', 'contentBase64'],
                properties: {
                  filename: { type: 'string', example: 'notes.json' },
                  contentBase64: { type: 'string' },
                  contentType: { type: 'string', example: 'application/json' },
                  folder: { type: 'string', enum: ['files', 'datasets', 'models'] },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Object stored in RustFS' } },
      },
    },
    '/api/storage/download': {
      get: {
        tags: ['RustFS Object Storage'],
        summary: 'Download a stored object from RustFS by key',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'key', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Binary object payload' } },
      },
    },
    '/api/storage/object': {
      delete: {
        tags: ['RustFS Object Storage'],
        summary: 'Delete a stored object from RustFS by key',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['key'],
                properties: { key: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Object deleted from RustFS' } },
      },
    },
  },
};
