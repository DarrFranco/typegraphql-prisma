---
title: Installation
sidebar_position: 1
---

:::info
Use Node.js 20.19+, 22.12+, or 24+ with this Prisma 7 fork.
:::

### TypeGraphQL

First of all, you should perform all the steps described in the TypeGraphQL installation instruction:

https://typegraphql.com/docs/installation.html

### `typegraphql-prisma` generator

After that, you have to install the generator, as a dev dependency:

```sh
npm i -D typegraphql-prisma
```

Furthermore, `typegraphql-prisma` requires Prisma to work properly, so please install Prisma dependencies if you don't have it already installed:

```sh
npm i -D prisma@7.10.1
npm i @prisma/client@7.10.1
```

Use the same Prisma version for the CLI, client and database driver adapter.
Configure the CLI database URL in `prisma.config.ts` and pass the adapter to `new PrismaClient({ adapter })`.

For a CommonJS project, place the generated client and GraphQL code in separate directories.
The generator also accepts the legacy `prisma-client-js` provider.

```prisma
generator client {
  provider = "prisma-client"
  output = "../src/client"
  moduleFormat = "cjs"
  importFileExtension = "js"
}

generator graphql {
  provider = "typegraphql-prisma"
  output = "../src/graphql"
}
```

### Additional dependencies

You also need to install the GraphQL Scalars library (to support the Prisma `Json`, `BigInt` and `Byte` types):

```sh
npm i graphql-scalars
```

In order to properly support the aggregate and group by queries, the `graphql-fields` package is used, so it also has to be installed:

```sh
npm i graphql-fields @types/graphql-fields
```

Finally, please also install the `tslib` package, which is required for [applying the additional decorators](../advanced/additional-decorators.md) properly:

```sh
npm i tslib
```

### TypeScript configuration

As prisma emits multiple files, make sure you have your tsconfig set properly to `"module": "commonjs"`:

```json {4}
{
  "compilerOptions": {
    "target": "es2021",
    "module": "commonjs",
    "lib": ["es2021"],
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true
  }
}
```

Otherwise you may experience runtime errors like `ReferenceError: Cannot access 'BankAccountWhereInput' before initialization`.
It's because those generated files rely on each other, so `commonjs` is needed to handle that cyclic imports.
