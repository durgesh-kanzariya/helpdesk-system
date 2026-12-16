import { faker } from '@faker-js/faker';

export interface FakeUserData {
  name: string;
  email: string;
  password: string;
}

export interface FakeTicketData {
  title: string;
  description: string;
  building: string;
  floor: string;
  room: string;
}

export function createFakeUser(): FakeUserData {
  const uniqueTag = faker.string.alphanumeric(8).toLowerCase();
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  return {
    name: `${firstName} ${lastName}`,
    email: faker.internet.email({
      firstName: `${firstName}.${uniqueTag}`,
      lastName,
      provider: 'example.invalid',
    }).toLowerCase(),
    password: `Aa1!${faker.internet.password({ length: 12 })}`,
  };
}

export function createFakeTicketInput(): FakeTicketData {
  return {
    title: `${faker.hacker.verb()} ${faker.commerce.productName()}`.slice(0, 120),
    description: faker.lorem.sentences(2),
    building: faker.helpers.arrayElement(['A', 'B', 'C', 'North Wing']),
    floor: String(faker.number.int({ min: 1, max: 8 })),
    room: String(faker.number.int({ min: 101, max: 499 })),
  };
}
