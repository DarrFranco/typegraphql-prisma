import { GeneratorOptions } from "@prisma/generator-helper";
import { promises as asyncFs } from "fs";
import path from "path";

import generateCode from "../generator/generate-code";
import { ensureInstalledCorrectPrismaPackage } from "../utils/prisma-version";
import removeDir from "../utils/removeDir";
import {
  ExternalGeneratorOptions,
  InternalGeneratorOptions,
} from "../generator/options";
import { ALL_EMIT_BLOCK_KINDS } from "../generator/emit-block";
import {
  parseStringBoolean,
  parseStringArray,
  parseStringEnum,
  parseString,
} from "./helpers";

export async function generate(options: GeneratorOptions) {
  ensureInstalledCorrectPrismaPackage();
  const outputDir = options.generator.output?.value;
  const client = options.otherGenerators.find(
    it =>
      it.provider.value === "prisma-client" ||
      it.provider.value === "prisma-client-js",
  );
  if (!outputDir || !client?.output?.value) {
    throw new Error(
      "TypeGraphQL requires an output directory and a prisma-client or prisma-client-js generator.",
    );
  }
  const prismaClientPath =
    client.provider.value === "prisma-client"
      ? path.join(client.output.value, "client")
      : client.output.value;

  const generatorConfig = options.generator.config;
  // TODO: make this type `?-` and `| undefined`
  const externalConfig: ExternalGeneratorOptions = {
    emitDMMF: parseStringBoolean(generatorConfig.emitDMMF),
    emitTranspiledCode: parseStringBoolean(generatorConfig.emitTranspiledCode),
    simpleResolvers: parseStringBoolean(generatorConfig.simpleResolvers),
    useOriginalMapping: parseStringBoolean(generatorConfig.useOriginalMapping),
    useUncheckedScalarInputs: parseStringBoolean(
      generatorConfig.useUncheckedScalarInputs,
    ),
    emitIdAsIDType: parseStringBoolean(generatorConfig.emitIdAsIDType),
    emitOnly: parseStringArray(
      generatorConfig.emitOnly,
      "emitOnly",
      ALL_EMIT_BLOCK_KINDS,
    ),
    useSimpleInputs: parseStringBoolean(generatorConfig.useSimpleInputs),
    emitRedundantTypesInfo: parseStringBoolean(
      generatorConfig.emitRedundantTypesInfo,
    ),
    customPrismaImportPath: parseString(
      generatorConfig.customPrismaImportPath,
      "customPrismaImportPath",
    ),
    contextPrismaKey: parseString(
      generatorConfig.contextPrismaKey,
      "contextPrismaKey",
    ),
    omitInputFieldsByDefault: parseStringArray(
      generatorConfig.omitInputFieldsByDefault,
      "omitInputFieldsByDefault",
    ),
    omitOutputFieldsByDefault: parseStringArray(
      generatorConfig.omitOutputFieldsByDefault,
      "omitOutputFieldsByDefault",
    ),
    formatGeneratedCode:
      parseStringBoolean(generatorConfig.formatGeneratedCode) ??
      parseStringEnum(
        generatorConfig.formatGeneratedCode,
        "formatGeneratedCode",
        ["prettier", "tsc"] as const,
      ),
    emitIsAbstract: parseStringBoolean(generatorConfig.emitIsAbstract) ?? false,
  };
  const internalConfig: InternalGeneratorOptions = {
    outputDirPath: outputDir,
    prismaClientPath,
    useDefaultPrismaClient:
      client.provider.value === "prisma-client-js" && !client.isCustomOutput,
  };

  await asyncFs.mkdir(outputDir, { recursive: true });
  await removeDir(outputDir, true);
  if (externalConfig.emitDMMF) {
    await asyncFs.writeFile(
      path.resolve(outputDir, "dmmf.json"),
      JSON.stringify(options.dmmf, null, 2),
    );
  }

  await generateCode(options.dmmf, {
    ...externalConfig,
    ...internalConfig,
  });
  return "";
}
