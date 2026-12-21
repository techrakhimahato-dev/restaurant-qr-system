import mongoose, { Schema } from "mongoose";
import type { Model } from "mongoose";
import { getCurrentTenant } from "./context.ts";

export function tenantModel<T = any>(name: string, schema: Schema): Model<T> {
  const resolve = () => {
    const connection = getCurrentTenant()?.connection ?? mongoose.connection;
    return (connection.models[name] as Model<T> | undefined) ?? connection.model<T>(name, schema);
  };
  const target = function TenantModelProxy() {};
  return new Proxy(target, {
    get(_target, property) {
      const model = resolve();
      const value = Reflect.get(model, property, model);
      return typeof value === "function" ? value.bind(model) : value;
    },
    apply(_target, thisArgument, argumentsList) {
      return Reflect.apply(resolve() as unknown as Function, thisArgument, argumentsList);
    },
    construct(_target, argumentsList) {
      return Reflect.construct(resolve() as unknown as Function, argumentsList);
    },
    set(_target, property, value) {
      Reflect.set(resolve(), property, value, resolve());
      return true;
    },
  }) as unknown as Model<T>;
}
