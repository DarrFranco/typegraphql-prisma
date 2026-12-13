const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
require("reflect-metadata");
const { graphql } = require("graphql");
const { buildSchema } = require("type-graphql");

for (const provider of ["prisma-client", "prisma-client-js"]) {
  test(`Prisma 7 bulk mutations with ${provider}`, async t => {
    const artifacts = path.join(__dirname, "artifacts");
    mkdirSync(artifacts, { recursive: true });
    const cwd = mkdtempSync(path.join(artifacts, "prisma7-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    writeFileSync(
      path.join(cwd, "schema.prisma"),
      `
      datasource db {
        provider = "sqlite"
      }
      generator client {
        provider = "${provider}"
        output = "./client"
        ${provider === "prisma-client" ? 'moduleFormat = "cjs"' : ""}
      }
      generator graphql {
        provider = "node ../../../lib/generator.js"
        output = "./graphql"
      }
      model Author {
        id Int @id
        posts Post[]
        drafts Draft[]
      }
      model Draft {
        id Int @id
        authorId Int?
        author Author? @relation(fields: [authorId], references: [id])
      }
      model Post {
        id Int @id
        authorId Int
        author Author @relation(fields: [authorId], references: [id])
      }
      `,
    );
    const run = (file, ...args) =>
      execFileSync(process.execPath, [file, ...args], {
        cwd,
        stdio: "inherit",
      });
    const prisma = require.resolve("prisma/package.json");
    run(path.join(path.dirname(prisma), require(prisma).bin.prisma), "generate");
    run(
      require.resolve("typescript/bin/tsc"),
      "--target", "ES2021",
      "--module", "commonjs",
      "--experimentalDecorators",
      "--emitDecoratorMetadata",
      "--esModuleInterop",
      "--strict",
      "--skipLibCheck",
      "graphql/index.ts",
    );

    const { resolvers } = require(path.join(cwd, "graphql"));
    const schema = await buildSchema({ resolvers, validate: false });
    for (const [model, filter] of [
      ["Post", "AuthorRelationFilter"],
      ["Draft", "AuthorNullableRelationFilter"],
    ]) {
      const fields = schema.getType(`${model}WhereInput`).getFields();
      assert.equal(String(fields.author.type), filter);
    }
    for (const operation of ["createManyAndReturn", "updateManyAndReturn"]) {
      const data = operation === "createManyAndReturn"
        ? "[{id:1, authorId:2}]"
        : "{id:{set:1}}";
      const post = {
        [operation]: ({ include }) => {
          assert.deepEqual(include, { author: true });
          return [{ id: 1, author: { id: 2 } }];
        },
      };
      const result = await graphql({
        schema,
        source: `mutation { rows: ${operation}Post(data:${data}) { id author { id } } }`,
        contextValue: { prisma: { post } },
      });
      assert.ifError(result.errors?.[0]);
      assert.equal(result.data.rows[0].author.id, 2);
    }
  });
}
