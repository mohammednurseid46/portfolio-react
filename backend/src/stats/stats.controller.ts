import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Controller('stats')
@ApiTags('Stats')
export class StatsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public() @Get()
  @ApiOperation({
    summary: 'Get public portfolio counts from the database',
    description: 'Returns the current number of projects, skills, and services in the database. This endpoint requires no authentication or request body.',
  })
  @ApiResponse({ status: 200, description: 'JSON object containing project, skill, and service counts.' })
  async get() {
    const [projects, skills, services] = await Promise.all([
      this.prisma.project.count(),
      this.prisma.skill.count(),
      this.prisma.service.count(),
    ]);
    return { projects, skills, services };
  }
}
