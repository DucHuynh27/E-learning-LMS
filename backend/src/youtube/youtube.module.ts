import { Module } from '@nestjs/common';
import { LessonsModule } from '../lessons/lessons.module.js';
import { SectionsModule } from '../sections/sections.module.js';
import { YoutubeController } from './youtube.controller.js';
import { YoutubeService } from './youtube.service.js';

@Module({
  imports: [LessonsModule, SectionsModule],
  controllers: [YoutubeController],
  providers: [YoutubeService],
})
export class YoutubeModule {}
