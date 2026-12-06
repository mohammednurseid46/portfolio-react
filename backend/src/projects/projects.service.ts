import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { compactPositions } from '../common/utils/compact-positions';
import { ProjectDto, UpdateProjectDto } from './dto/project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}
  findAll(category?: string) {
    return this.prisma.project.findMany({
      where: category ? { category: category as any } : undefined,
      orderBy: { position: 'asc' },
    });
  }
  create(dto: ProjectDto) { return this.prisma.project.create({ data: dto }); }
  update(id: string, dto: UpdateProjectDto) {
    return this.prisma.project.update({ where: { id }, data: dto }).catch(() => {
      throw new NotFoundException('Project not found');
    });
  }
  async remove(id: string) {
    return this.prisma.$transaction(async (transaction) => {
      const project = await transaction.project.findUnique({ where: { id }, select: { id: true } });
      if (!project) throw new NotFoundException('Project not found');

      const deleted = await transaction.project.delete({ where: { id } });
      const remaining = await transaction.project.findMany({
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, position: true },
      });
      await compactPositions(remaining, (itemId, position) =>
        transaction.project.update({ where: { id: itemId }, data: { position } }),
      );
      return deleted;
    });
  }
}
