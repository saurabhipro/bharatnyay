import { Container } from "@/components/ui";

export default function NotFound() {
  return (
    <Container className="py-24">
      <h1 className="font-display text-4xl text-heading">This page is not on the platform</h1>
      <p className="mt-3 text-muted">هذه الصفحة ليست على المنصة</p>
      <div className="mt-8 flex gap-6">
        <a className="font-semibold text-palm" href="/en">
          Home
        </a>
        <a className="font-semibold text-palm" href="/ar">
          الرئيسية
        </a>
      </div>
    </Container>
  );
}
