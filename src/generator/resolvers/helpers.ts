import { OptionalKind, MethodDeclarationStructure, Writers } from "ts-morph";

import { DmmfDocument } from "../dmmf/dmmf-document";
import { DMMF } from "../dmmf/types";
import { GeneratorOptions } from "../options";

export function generateCrudResolverClassMethodDeclaration(
  action: DMMF.Action,
  mapping: DMMF.ModelMapping,
  dmmfDocument: DmmfDocument,
  generatorOptions: GeneratorOptions,
): OptionalKind<MethodDeclarationStructure> {
  return {
    name: action.name,
    isAsync: true,
    returnType: `Promise<${action.returnTSType}>`,
    decorators: [
      {
        name: `TypeGraphQL.${action.operation}`,
        arguments: [
          `_returns => ${action.typeGraphQLType}`,
          Writers.object({
            nullable: `${!action.method.isRequired}`,
          }),
        ],
      },
    ],
    parameters: [
      {
        name: "ctx",
        // TODO: import custom `ContextType`
        type: "any",
        decorators: [{ name: "TypeGraphQL.Ctx", arguments: [] }],
      },
      {
        name: "info",
        type: "GraphQLResolveInfo",
        decorators: [{ name: "TypeGraphQL.Info", arguments: [] }],
      },
      ...(!action.argsTypeName
        ? []
        : [
            {
              name: "args",
              type: action.argsTypeName,
              decorators: [
                {
                  name: "TypeGraphQL.Args",
                  arguments: generatorOptions.emitRedundantTypesInfo
                    ? [`_type => ${action.argsTypeName}`]
                    : [],
                },
              ],
            },
          ]),
    ],
    statements: resolverStatements(action, mapping, dmmfDocument),
  };
}

function resolverStatements(
  action: DMMF.Action,
  mapping: DMMF.ModelMapping,
  dmmfDocument: DmmfDocument,
) {
  const method = `getPrismaFromContext(ctx).${mapping.collectionName}.${action.prismaMethod}`;
  switch (action.kind) {
    case DMMF.ModelAction.aggregate:
      return [
        `return ${method}({
        ...args,
        ...transformInfoIntoPrismaArgs(info),
      });`,
      ];
    case DMMF.ModelAction.groupBy:
      return [
        `const { _count, _avg, _sum, _min, _max } = transformInfoIntoPrismaArgs(info);`,
        `return ${method}({
          ...args,
          ...Object.fromEntries(
            Object.entries({ _count, _avg, _sum, _min, _max }).filter(([_, v]) => v != null)
          ),
        });`,
      ];
    case DMMF.ModelAction.createManyAndReturn:
    case DMMF.ModelAction.updateManyAndReturn: {
      const output = dmmfDocument.schema.outputTypes.find(
        type => type.typeName === action.outputTypeName,
      )!;
      const relations = output.fields
        .filter(field => field.outputType.namespace === "model")
        .map(field => field.name);
      if (!relations.length) {
        return [`return ${method}({ ...args });`];
      }
      return [
        `const fields = transformInfoIntoPrismaArgs(info);`,
        `const include = Object.fromEntries(
          ${JSON.stringify(relations)}.filter(name => fields[name]).map(name => [name, true])
        );`,
        `return ${method}({
          ...args,
          ...(Object.keys(include).length && { include }),
        });`,
      ];
    }
    default:
      return [
        `const { _count } = transformInfoIntoPrismaArgs(info);
        return ${method}({
          ...args,
          ...(_count && transformCountFieldIntoSelectRelationsCount(_count)),
        });`,
      ];
  }
}
