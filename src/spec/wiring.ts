import { parse } from '@babel/parser';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export interface Resolved {
  actions: Set<string>;
  setters: Set<string>;
  tokens: Set<string>;
  members: Map<string, Resolved>;
}

export interface ControlOccurrence {
  file: string;
  context: string;
  actions: Set<string>;
  setters: Set<string>;
  tokens: Set<string>;
  hasDisabled: boolean;
}

export interface WiringResult {
  occurrences: Map<string, ControlOccurrence[]>;
  unresolved: string[];
}

const ROOT = process.cwd();

function empty(): Resolved {
  return { actions: new Set(), setters: new Set(), tokens: new Set(), members: new Map() };
}

function merge(target: Resolved, source: Resolved): void {
  for (const action of source.actions) target.actions.add(action);
  for (const setter of source.setters) target.setters.add(setter);
  for (const token of source.tokens) target.tokens.add(token);
  for (const [name, member] of source.members) {
    if (!target.members.has(name)) target.members.set(name, empty());
    merge(target.members.get(name)!, member);
  }
}

function serialize(resolved: Resolved): string {
  const members = [...resolved.members.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, member]) => `${name}:${serialize(member)}`)
    .join(',');
  return `${[...resolved.actions].sort().join('|')};${[...resolved.setters].sort().join('|')};${[...resolved.tokens].sort().join('|')};{${members}}`;
}

function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null;
  const base = resolve(ROOT, dirname(from), specifier);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      const relative = candidate.slice(ROOT.length + 1).replaceAll('\\', '/');
      return relative;
    }
  }
  return null;
}

interface ComponentInfo {
  file: string;
  fnName: string;
  props: Set<string>;
  setters: Map<string, string>;
  setterNames: Set<string>;
  bindings: Map<string, any>;
  functions: Map<string, any>;
}

interface ElementRecord {
  file: string;
  context: string;
  tag: string;
  controlIds: string[];
  handlers: any[];
  attributes: Array<{ name: string; expr: any }>;
  hasDisabled: boolean;
}

interface FileInfo {
  file: string;
  ast: any;
  imports: Map<string, { file: string; imported: string }>;
  functions: Map<string, any>;
  setters: Map<string, string>;
  setterNames: Set<string>;
  components: Map<string, ComponentInfo>;
  elements: ElementRecord[];
  hookContexts?: Map<string, ComponentInfo>;
}

const fileCache = new Map<string, FileInfo>();

function walk(node: any, visit: (node: any) => void): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (typeof node.type === 'string') visit(node);
  for (const key of Object.keys(node)) {
    if (
      key === 'loc' ||
      key === 'start' ||
      key === 'end' ||
      key === 'leadingComments' ||
      key === 'trailingComments' ||
      key === 'innerComments' ||
      key === 'extra'
    ) {
      continue;
    }
    const value = node[key];
    if (Array.isArray(value)) {
      for (const child of value) walk(child, visit);
    } else if (value && typeof value === 'object' && typeof value.type === 'string') {
      walk(value, visit);
    }
  }
}

function stringLiterals(node: any): string[] {
  const out: string[] = [];
  walk(node, (entry) => {
    if (entry.type === 'StringLiteral') out.push(entry.value);
  });
  return out;
}

function propNames(params: any[]): Set<string> {
  const names = new Set<string>();
  const first = params[0];
  if (first && first.type === 'ObjectPattern') {
    for (const property of first.properties) {
      if (property.type === 'ObjectProperty' && property.key.type === 'Identifier') {
        names.add(property.key.name);
      }
    }
  }
  return names;
}

function getFile(file: string): FileInfo {
  const cached = fileCache.get(file);
  if (cached) return cached;
  const source = readFileSync(join(ROOT, file), 'utf8');
  const ast = parse(source, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });
  const imports = new Map<string, { file: string; imported: string }>();
  const functions = new Map<string, any>();
  const setters = new Map<string, string>();
  const setterNames = new Set<string>();

  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement;
    if (statement.type === 'ImportDeclaration' && statement.source?.value) {
      const target = resolveImport(file, statement.source.value);
      if (target) {
        for (const specifier of statement.specifiers) {
          const importedName = (specifier as any).imported;
          const imported =
            specifier.type === 'ImportDefaultSpecifier'
              ? 'default'
              : specifier.type === 'ImportNamespaceSpecifier'
                ? '*'
                : (importedName.name ?? importedName.value);
          imports.set(specifier.local.name, { file: target, imported });
        }
      }
    }
    if (declaration?.type === 'FunctionDeclaration' && declaration.id?.name) {
      functions.set(declaration.id.name, declaration);
    }
  }

  walk(ast.program, (node) => {
    if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier' && node.init) {
      if (node.init.type === 'ArrowFunctionExpression' || node.init.type === 'FunctionExpression') {
        if (!functions.has(node.id.name)) functions.set(node.id.name, node.init);
      }
    }
    if (
      node.type === 'VariableDeclarator' &&
      node.id?.type === 'ArrayPattern' &&
      node.init?.type === 'CallExpression' &&
      node.init.callee?.type === 'Identifier' &&
      node.init.callee.name === 'useState'
    ) {
      const first = node.id.elements[0];
      const second = node.id.elements[1];
      if (first?.type === 'Identifier' && second?.type === 'Identifier') {
        setters.set(second.name, first.name);
        setterNames.add(second.name);
      }
    }
  });

  const info: FileInfo = {
    file,
    ast,
    imports,
    functions,
    setters,
    setterNames,
    components: new Map(),
    elements: [],
  };

  const componentFunctions: any[] = [];
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type === 'FunctionDeclaration' && declaration.id?.name && declaration.body) {
      let hasJsx = false;
      walk(declaration.body, (node) => {
        if (node.type === 'JSXElement') hasJsx = true;
      });
      if (hasJsx) componentFunctions.push(declaration);
    }
  }

  for (const declaration of componentFunctions) {
    const fnName = declaration.id.name;
    const bindings = new Map<string, any>();
    walk(declaration.body, (node) => {
      if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier' && node.init) {
        bindings.set(node.id.name, node.init);
      }
    });
    const component: ComponentInfo = {
      file,
      fnName,
      props: propNames(declaration.params ?? []),
      setters,
      setterNames,
      bindings,
      functions,
    };
    info.components.set(fnName, component);

    walk(declaration.body, (node) => {
      if (node.type !== 'JSXOpeningElement') return;
      const nameNode = node.name;
      const tag =
        nameNode.type === 'JSXIdentifier'
          ? nameNode.name
          : nameNode.type === 'JSXMemberExpression'
            ? `${nameNode.object.name}.${nameNode.property.name}`
            : '';
      if (!tag) return;
      const controlIds: string[] = [];
      const handlers: any[] = [];
      const attributes: Array<{ name: string; expr: any }> = [];
      let hasDisabled = false;
      for (const attr of node.attributes ?? []) {
        if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') continue;
        const attrName = attr.name.name;
        if (attrName === 'disabled') hasDisabled = true;
        const value = attr.value;
        const expr =
          value?.type === 'JSXExpressionContainer'
            ? value.expression
            : value?.type === 'StringLiteral'
              ? value
              : null;
        if (
          attrName === 'data-control-id' ||
          attrName === 'controlId' ||
          attrName === 'cardControlId' ||
          attrName === 'removeControlId'
        ) {
          if (value?.type === 'StringLiteral') controlIds.push(value.value);
          else if (value?.type === 'JSXExpressionContainer') {
            for (const literal of stringLiterals(value.expression)) controlIds.push(literal);
          }
        }
        if (attrName.startsWith('on') && value?.type === 'JSXExpressionContainer') {
          handlers.push(value.expression);
        }
        if (value && expr) attributes.push({ name: attrName, expr });
      }
      if (controlIds.length > 0 || tag[0] === tag[0]!.toUpperCase()) {
        info.elements.push({
          file,
          context: fnName,
          tag,
          controlIds: [...new Set(controlIds)],
          handlers,
          attributes,
          hasDisabled,
        });
      }
    });
  }

  fileCache.set(file, info);
  return info;
}

function targetContext(
  tag: string,
  current: ComponentInfo,
): { file: string; fnName: string } | null {
  const info = getFile(current.file);
  const imported = info.imports.get(tag);
  if (imported) {
    const child = getFile(imported.file);
    let fnName = imported.imported;
    if (!child.components.has(fnName)) {
      fnName = child.components.keys().next().value ?? '';
    }
    if (!fnName) return null;
    return { file: imported.file, fnName };
  }
  if (info.components.has(tag)) return { file: current.file, fnName: tag };
  return null;
}

class Resolver {
  constructor(private readonly propMaps: Map<string, Map<string, Resolved>>) {}

  private key(file: string, fnName: string): string {
    return `${file}#${fnName}`;
  }

  private bindingRes(
    component: ComponentInfo,
    name: string,
    visited: Set<string>,
  ): Resolved | null {
    const init = component.bindings.get(name);
    if (!init) return null;
    const key = `binding:${component.file}#${component.fnName}:${name}`;
    if (visited.has(key)) return empty();
    visited.add(key);
    const resolved = this.expr(init, component, visited);
    visited.delete(key);
    return resolved;
  }

  private functionRes(component: ComponentInfo, node: any, visited: Set<string>): Resolved {
    const key = `fn:${component.file}#${component.fnName}:${node.start ?? 0}`;
    if (visited.has(key)) return empty();
    visited.add(key);
    const resolved =
      node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression'
        ? this.expr(node.body, component, visited)
        : node.type === 'FunctionDeclaration' && node.body
          ? this.expr(node.body, component, visited)
          : empty();
    visited.delete(key);
    return resolved;
  }

  private identifierRes(
    name: string,
    component: ComponentInfo,
    visited: Set<string>,
  ): Resolved | null {
    const out = empty();
    const fileInfo = getFile(component.file);
    if (fileInfo.setterNames.has(name)) out.setters.add(name);
    const propResolved = this.propMaps.get(this.key(component.file, component.fnName))?.get(name);
    if (propResolved) merge(out, propResolved);
    const binding = this.bindingRes(component, name, visited);
    if (binding) merge(out, binding);
    const fn = fileInfo.functions.get(name);
    if (fn && this.propMaps.get(this.key(component.file, component.fnName))?.has(name) !== true) {
      merge(out, this.functionRes(component, fn, visited));
    }
    out.tokens.add(name);
    if (
      out.actions.size === 0 &&
      out.setters.size === 0 &&
      out.members.size === 0 &&
      !binding &&
      !fn &&
      !propResolved
    ) {
      return out;
    }
    return out;
  }

  private hookReturnRes(
    component: ComponentInfo,
    node: any,
    visited: Set<string>,
  ): Resolved | null {
    if (
      node.type !== 'CallExpression' ||
      node.callee?.type !== 'Identifier' ||
      !node.callee.name.startsWith('use')
    ) {
      return null;
    }
    const info = getFile(component.file);
    const imported = info.imports.get(node.callee.name);
    if (!imported) return null;
    return this.exportObjectRes(imported.file, imported.imported, visited);
  }

  private exportObjectRes(file: string, fnName: string, visited: Set<string>): Resolved {
    const info = getFile(file);
    const fn = info.functions.get(fnName);
    if (!fn?.body) return empty();
    const component = info.components.get(fnName) ?? {
      file,
      fnName,
      props: propNames(fn.params ?? []),
      setters: info.setters,
      setterNames: info.setterNames,
      bindings: new Map<string, any>(),
      functions: info.functions,
    };
    if (!info.components.has(fnName)) {
      const bindings = new Map<string, any>();
      walk(fn.body, (node) => {
        if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier' && node.init) {
          bindings.set(node.id.name, node.init);
        }
      });
      component.bindings = bindings;
    }
    let result: Resolved | null = null;
    walk(fn.body, (node) => {
      if (node.type === 'ReturnStatement' && node.argument?.type === 'ObjectExpression') {
        result = this.objectRes(node.argument, component, visited);
      }
    });
    return result ?? empty();
  }

  private objectRes(node: any, component: ComponentInfo, visited: Set<string>): Resolved {
    const out = empty();
    for (const property of node.properties ?? []) {
      if (property.type === 'SpreadElement') {
        merge(out, this.expr(property.argument, component, visited));
      } else if (property.type === 'ObjectProperty') {
        if (property.key?.type === 'Identifier' && property.key.name === 'type') {
          if (property.value?.type === 'StringLiteral') out.actions.add(property.value.value);
        }
        const keyName =
          property.key?.type === 'Identifier'
            ? property.key.name
            : property.key?.type === 'StringLiteral'
              ? property.key.value
              : null;
        const valueRes = this.expr(property.value, component, visited);
        if (keyName) {
          if (!out.members.has(keyName)) out.members.set(keyName, empty());
          merge(out.members.get(keyName)!, valueRes);
        }
        merge(out, valueRes);
      }
    }
    return out;
  }

  expr(node: any, component: ComponentInfo, visited: Set<string>): Resolved {
    const out = empty();
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) {
      for (const child of node) merge(out, this.expr(child, component, visited));
      return out;
    }
    if (typeof node.type !== 'string') return out;
    if (node.type === 'StringLiteral') {
      out.tokens.add(node.value);
      return out;
    }
    if (node.type === 'Identifier') {
      const resolved = this.identifierRes(node.name, component, visited);
      if (resolved) merge(out, resolved);
      return out;
    }
    if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
      return this.functionRes(component, node, visited);
    }
    if (node.type === 'ObjectExpression') {
      return this.objectRes(node, component, visited);
    }
    if (node.type === 'CallExpression') {
      const hook = this.hookReturnRes(component, node, visited);
      if (hook) merge(out, hook);
      // Generic traversal below also visits arguments and callee.
    }
    if (node.type === 'MemberExpression') {
      const objectRes = this.expr(node.object, component, visited);
      const propertyName = node.computed
        ? node.property?.type === 'StringLiteral'
          ? node.property.value
          : null
        : node.property?.type === 'Identifier'
          ? node.property.name
          : null;
      if (propertyName && objectRes.members.has(propertyName)) {
        merge(out, objectRes.members.get(propertyName)!);
      } else {
        merge(out, objectRes);
        if (propertyName) out.tokens.add(propertyName);
      }
      return out;
    }
    if (node.type === 'ObjectProperty') {
      if (node.key?.type === 'Identifier' && node.key.name === 'type') {
        if (node.value?.type === 'StringLiteral') out.actions.add(node.value.value);
      }
      merge(out, this.expr(node.value, component, visited));
      return out;
    }
    for (const key of Object.keys(node)) {
      if (
        key === 'loc' ||
        key === 'start' ||
        key === 'end' ||
        key === 'leadingComments' ||
        key === 'trailingComments' ||
        key === 'innerComments' ||
        key === 'extra'
      ) {
        continue;
      }
      const value = node[key];
      if (Array.isArray(value)) {
        for (const child of value) merge(out, this.expr(child, component, visited));
      } else if (value && typeof value === 'object' && typeof value.type === 'string') {
        merge(out, this.expr(value, component, visited));
      }
    }
    return out;
  }
}

export function analyzeWiring(files: string[]): WiringResult {
  const parsed = new Set<FileInfo>();
  for (const file of files) parsed.add(getFile(file));

  const propMaps = new Map<string, Map<string, Resolved>>();
  const keyOf = (file: string, fnName: string): string => `${file}#${fnName}`;
  for (const info of parsed) {
    for (const fnName of info.components.keys()) {
      propMaps.set(keyOf(info.file, fnName), new Map());
    }
  }

  const usages: Array<{
    parent: ComponentInfo;
    targetKey: string;
    props: Array<{ name: string; expr: any }>;
  }> = [];
  for (const info of parsed) {
    for (const element of info.elements) {
      const parent = info.components.get(element.context);
      if (!parent) continue;
      const target = targetContext(element.tag, parent);
      if (!target) continue;
      const targetKey = keyOf(target.file, target.fnName);
      if (!propMaps.has(targetKey)) propMaps.set(targetKey, new Map());
      usages.push({ parent, targetKey, props: element.attributes });
    }
  }

  let previous = '';
  for (let iteration = 0; iteration < 12; iteration++) {
    const resolver = new Resolver(propMaps);
    for (const usage of usages) {
      const targetMap = propMaps.get(usage.targetKey)!;
      for (const prop of usage.props) {
        const resolved = resolver.expr(prop.expr, usage.parent, new Set());
        if (!targetMap.has(prop.name)) targetMap.set(prop.name, empty());
        merge(targetMap.get(prop.name)!, resolved);
      }
    }
    const snapshot = [...propMaps.entries()]
      .map(
        ([key, map]) =>
          `${key}:${[...map.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, value]) => `${name}=${serialize(value)}`)
            .join(',')}`,
      )
      .sort()
      .join('\n');
    if (snapshot === previous) break;
    previous = snapshot;
  }

  const resolver = new Resolver(propMaps);
  const occurrences = new Map<string, ControlOccurrence[]>();
  for (const info of parsed) {
    for (const element of info.elements) {
      if (element.controlIds.length === 0) continue;
      const parent = info.components.get(element.context);
      if (!parent) continue;
      const resolved = empty();
      for (const handler of element.handlers) {
        merge(resolved, resolver.expr(handler, parent, new Set()));
      }
      for (const id of element.controlIds) {
        if (!occurrences.has(id)) occurrences.set(id, []);
        occurrences.get(id)!.push({
          file: element.file,
          context: keyOf(element.file, element.context),
          actions: resolved.actions,
          setters: resolved.setters,
          tokens: resolved.tokens,
          hasDisabled: element.hasDisabled,
        });
      }
    }
  }
  return { occurrences, unresolved: [] };
}
