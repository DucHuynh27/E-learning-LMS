import { Button } from "@/components/ui/button";
import { Text } from "@/components/text";
import { Heading } from "@/components/heading";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, ChartNoAxesColumnIncreasing, Code2, Palette } from "lucide-react";

export default function Home() {
  return (
    <div>
      <section className="site-container site-content">
        <div className="site-panel relative overflow-hidden bg-linear-to-br from-primary/10 via-card to-card p-6 sm:p-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full border-[32px] border-primary/5 sm:size-96" />
          <div className="relative max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-primary">
              E-learning LMS · Học theo lộ trình
            </p>
            <Heading className="max-w-xl text-balance">
              Học kiến thức mới. Tiến gần mục tiêu của bạn.
            </Heading>
            <Text className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Khám phá các khóa học có bài học lý thuyết, video và trắc nghiệm.
              Theo dõi tiến độ để biết bạn đã đi được đến đâu.
            </Text>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" nativeButton={false} render={<Link href="/courses" />}>
                Khám phá khóa học <ArrowRight aria-hidden="true" />
              </Button>
              <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/learning/demo" />}>
                Xem lớp học mẫu
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="site-container pb-12 sm:pb-16" aria-labelledby="learning-benefits">
        <div className="mb-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Bắt đầu dễ dàng</p>
          <h2 id="learning-benefits" className="mt-1 text-2xl font-semibold">Một nơi cho cả lộ trình học</h2>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {[
            { icon: BookOpenCheck, title: "Nội dung rõ ràng", detail: "Nắm lý thuyết trước khi thực hành qua các bài học được sắp xếp theo chương." },
            { icon: ChartNoAxesColumnIncreasing, title: "Theo dõi tiến độ", detail: "Xem các bài đã hoàn thành và tiếp tục từ khóa học bạn đang theo đuổi." },
            { icon: Code2, title: "Kiểm tra kiến thức", detail: "Luyện tập bằng câu hỏi trắc nghiệm và nhận kết quả sau khi nộp bài." },
          ].map(({ icon: Icon, title, detail }) => (
            <li key={title} className="site-panel p-5">
              <span className="mb-4 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon aria-hidden="true" />
              </span>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y bg-muted/30">
        <div className="site-container py-10 sm:py-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Chọn chủ đề</p>
              <h2 className="mt-1 text-2xl font-semibold">Tìm hướng học phù hợp</h2>
            </div>
            <Link className="text-sm font-medium text-primary hover:underline" href="/courses">
              Xem toàn bộ khóa học
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Link href="/courses/programming" className="site-panel group flex items-center justify-between gap-4 p-5 transition hover:border-primary/40 hover:shadow-md">
              <span><span className="block font-semibold">Lập trình</span><span className="mt-1 block text-sm text-muted-foreground">Phát triển kỹ năng xây dựng phần mềm.</span></span>
              <Code2 aria-hidden="true" className="size-8 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="/courses/design" className="site-panel group flex items-center justify-between gap-4 p-5 transition hover:border-primary/40 hover:shadow-md">
              <span><span className="block font-semibold">Thiết kế</span><span className="mt-1 block text-sm text-muted-foreground">Học cách tạo trải nghiệm số trực quan.</span></span>
              <Palette aria-hidden="true" className="size-8 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
