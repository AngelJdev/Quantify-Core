import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import contract from "../../../../../packages/contracts/openapi.json";

let ajv: Ajv2020 | undefined;
const validators = new Map<string, (value: unknown) => boolean>();

// Loaded only when the API is used, never on the public shell's critical path.
export function validate<T>(schemaName: string, value: unknown): value is T {
  if (!ajv) {
    ajv = new Ajv2020({ strict: false });
    addFormats(ajv);
    ajv.addSchema({ $id: "core", components: { schemas: contract.components.schemas } });
  }
  let validator = validators.get(schemaName);
  if (!validator) {
    validator = ajv.compile<T>({ $ref: `core#/components/schemas/${schemaName}` });
    validators.set(schemaName, validator);
  }
  return validator(value);
}
