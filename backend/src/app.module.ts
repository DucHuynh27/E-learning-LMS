import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IpThrottleGuard } from './common/guards/ip-throttle.guard.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AppDataSource } from './database/data-source.js';
import { validateEnv } from './config/env.validation.js';
import { AuthModule } from './auth/auth.module.js';
import { UserModule } from './user/user.module.js';
import { LearningModule } from './learning/learning.module.js';
import { InstructorModule } from './instructor/instructor.module.js';
import { StreaksModule } from './streaks/streaks.module.js';
import { YoutubeModule } from './youtube/youtube.module.js';
import { CoursesModule } from './courses/courses.module.js';
import { SectionsModule } from './sections/sections.module.js';
import { LessonsModule } from './lessons/lessons.module.js';
import { EnrolmentsModule } from './enrolments/enrolments.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { QnaModule } from './qna/qna.module.js';
import { NotificationModule } from './notification/notification.module.js';
import { MediaModule } from './media/media.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    TypeOrmModule.forRootAsync({
      // App runtime không cần migrations — chỉ CLI chạy chúng.
      useFactory: () => ({ ...AppDataSource.options, migrations: [] }),
    }),
    UserModule,
    AuthModule,
    LearningModule,
    CoursesModule,
    SectionsModule,
    LessonsModule,
    EnrolmentsModule,
    RealtimeModule,
    QnaModule,
    NotificationModule,
    MediaModule,
    InstructorModule,
    StreaksModule,
    YoutubeModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Chạy trước auth guard (guard module cha chạy trước module con): chặn flood theo IP.
    { provide: APP_GUARD, useClass: IpThrottleGuard },
  ],
})
export class AppModule {}
