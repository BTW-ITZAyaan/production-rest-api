import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Production-Ready REST API',
      version: '1.0.0',
      description:
        'A robust, enterprise-grade REST API built with TypeScript, Express, Prisma, and Zod. Features include authentication, RBAC, rate limiting, input validation, logging, and Swagger docs.',
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 4000}`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/modules/**/*.ts', './src/swagger/**/*.ts'],
};

export default swaggerJsdoc(options);
