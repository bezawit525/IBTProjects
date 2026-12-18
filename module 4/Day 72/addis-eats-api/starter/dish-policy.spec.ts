import { DishPolicy } from '../src/common/policies/dish.policy.js';

describe('DishPolicy (starter skeleton — implement 12 cases)', () => {
  const _policy = new DishPolicy();

  it.todo('1. staff can edit any dish');
  it.todo('2. staff can manage any dish');
  it.todo('3. owning restaurant can edit its dish');
  it.todo('4. owning restaurant can manage its dish');
  it.todo('5. other restaurant cannot edit foreign dish');
  it.todo('6. other restaurant cannot manage foreign dish');
  it.todo('7. restaurant without restaurantId cannot edit');
  it.todo('8. restaurant without restaurantId cannot manage');
  it.todo('9. customer cannot edit');
  it.todo('10. customer cannot manage');
  it.todo('11. courier cannot edit');
  it.todo('12. courier cannot manage');
});
