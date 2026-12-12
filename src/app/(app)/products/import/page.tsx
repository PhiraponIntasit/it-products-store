import { requirePage } from '@/server/auth';
import { catalogOptions } from '@/server/products';
import { ImportView } from './view';

export default async function ImportProductsPage() {
  await requirePage('products');
  const { categories, brands } = await catalogOptions();
  return <ImportView categories={categories.map(c => [c.slug, c.name])} brands={brands.map(b => [b.slug, b.name])} />;
}
