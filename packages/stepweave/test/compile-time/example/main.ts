import { Name, User } from './user.schema'

const good = { name: '  Ada  ', age: 36, tags: { a: 'x', b: 'y', c: 'z' }, items: [{ id: 'one', done: true }] }
const bad = { name: 'x', age: '36', tags: { a: 1, b: 'y' }, items: [{ id: 'one', done: true, extra: 1 }, 2] }
// eslint-disable-next-line no-console -- example output.
console.log(JSON.stringify({ good: User.execute(good), bad: User.execute(bad), name: Name.execute(' Bo '), definition: User.definition.kind }))
