import CheckoutForm from "./CheckoutForm";

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const params = await searchParams;
  return <CheckoutForm courseKey={params.course ?? ""} />;
}
