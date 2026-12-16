import { z } from 'zod';

/** Largest quantity of one product in the cart (design 3.7, `cart:add`). */
export const MAX_QUANTITY = 10;

/** Money is always integer cents (CLAUDE.md, architecture rules). */
export const cents = z.number().int().nonnegative();

/** A product as returned by the mock API (`specs/mock-api`). */
export const ProductSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  priceCents: cents,
  category: z.string().min(1),
  rating: z.number().min(1).max(5),
  stock: z.number().int().nonnegative(),
  imageUrl: z.string().min(1),
});
export type Product = z.infer<typeof ProductSchema>;

/** One line of the cart (design 3.7). */
export const CartItemSchema = z.object({
  productId: z.string().min(1),
  title: z.string().min(1),
  unitPriceCents: cents,
  imageUrl: z.string().min(1),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
});
export type CartItem = z.infer<typeof CartItemSchema>;

/** The signed-in user of the optional session stub (design 3.7, `session:changed`). */
export const SessionUserSchema = z.object({ id: z.string().min(1), name: z.string().min(1) });
export type SessionUser = z.infer<typeof SessionUserSchema>;
