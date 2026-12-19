import { z } from "zod";
import { loginSchema, registerSchema } from "../schemas/auth.js";
import {
  createReplySchema,
  createTicketSchema,
  listTicketsSchema,
  updateTicketSchema,
} from "../schemas/ticket.js";

// request shapes come from the same schemas that validate them, so the docs cannot drift
const toSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });

const jsonBody = (schema: z.ZodType, example: object) => ({
  required: true,
  content: { "application/json": { schema: toSchema(schema), example } },
});

const queryParams = (schema: z.ZodObject) => {
  const { properties = {} } = toSchema(schema);
  return Object.entries(properties).map(([name, property]) => ({ name, in: "query", schema: property }));
};

const idParam = { name: "id", in: "path", required: true, schema: { type: "string" } };

const secured = [{ bearerAuth: [] }];

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Support Ticket Management API",
    version: "1.0.0",
    description:
      "Register or log in, copy the token, press **Authorize**, then open and track tickets. " +
      "Agents and admins are created with `npm run staff:create`.",
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create a customer account",
        requestBody: jsonBody(registerSchema, { email: "demo@example.com", password: "secret123" }),
        responses: {
          201: { description: "User and token" },
          400: { description: "Validation failed" },
          409: { description: "Email already registered" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in",
        requestBody: jsonBody(loginSchema, { email: "demo@example.com", password: "secret123" }),
        responses: {
          200: { description: "User and token" },
          401: { description: "Invalid email or password" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Current user",
        security: secured,
        responses: { 200: { description: "User" }, 401: { description: "Unauthorized" } },
      },
    },
    "/tickets": {
      post: {
        tags: ["Tickets"],
        summary: "Open a ticket (customers only)",
        security: secured,
        requestBody: jsonBody(createTicketSchema, {
          subject: "Cannot reset my password",
          description: "The reset email never arrives, even after several attempts.",
          priority: "HIGH",
        }),
        responses: {
          201: { description: "Created ticket" },
          400: { description: "Validation failed" },
          403: { description: "Staff cannot open tickets" },
          429: { description: "Rate limit reached" },
        },
      },
      get: {
        tags: ["Tickets"],
        summary: "List tickets: your own for customers, all for staff",
        security: secured,
        parameters: queryParams(listTicketsSchema),
        responses: { 200: { description: "Paginated tickets" } },
      },
    },
    "/tickets/{id}": {
      get: {
        tags: ["Tickets"],
        summary: "Ticket with its replies",
        security: secured,
        parameters: [idParam],
        responses: { 200: { description: "Ticket" }, 404: { description: "Ticket not found" } },
      },
      patch: {
        tags: ["Tickets"],
        summary: "Change status or priority (staff); assign an agent (admins)",
        security: secured,
        parameters: [idParam],
        requestBody: jsonBody(updateTicketSchema, { status: "IN_PROGRESS" }),
        responses: {
          200: { description: "Updated ticket" },
          400: { description: "Validation failed" },
          403: { description: "Not allowed" },
          404: { description: "Ticket not found" },
        },
      },
    },
    "/tickets/{id}/replies": {
      post: {
        tags: ["Tickets"],
        summary: "Reply to a ticket",
        security: secured,
        parameters: [idParam],
        requestBody: jsonBody(createReplySchema, { body: "Thanks, we are looking into it." }),
        responses: {
          201: { description: "Created reply" },
          404: { description: "Ticket not found" },
          409: { description: "Ticket is closed" },
        },
      },
    },
    "/admin/staff": {
      get: {
        tags: ["Admin"],
        summary: "Agents and admins, to pick an assignee from (admins only)",
        security: secured,
        responses: { 200: { description: "Staff members" }, 403: { description: "Not allowed" } },
      },
    },
    "/admin/stats": {
      get: {
        tags: ["Admin"],
        summary: "Ticket counts by status and priority (admins only)",
        security: secured,
        responses: { 200: { description: "Statistics" }, 403: { description: "Not allowed" } },
      },
    },
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: { 200: { description: "Service is up" } },
      },
    },
  },
};
