import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { compactPositions } from '../common/utils/compact-positions';
import { ServiceDto, UpdateServiceDto } from './dto/service.dto';
@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}
  findAll() { return this.prisma.service.findMany({ orderBy: { position: 'asc' } }); }
  create(dto: ServiceDto) { return this.prisma.service.create({ data: dto }); }
  update(id: string, dto: UpdateServiceDto) { return this.prisma.service.update({ where: { id }, data: dto }).catch(() => { throw new NotFoundException('Service not found'); }); }
  async remove(id: string) {
    return this.prisma.$transaction(async (transaction) => {
      const service = await transaction.service.findUnique({ where: { id }, select: { id: true } });
      if (!service) throw new NotFoundException('Service not found');

      const deleted = await transaction.service.delete({ where: { id } });
      const remaining = await transaction.service.findMany({
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, position: true },
      });
      await compactPositions(remaining, (itemId, position) =>
        transaction.service.update({ where: { id: itemId }, data: { position } }),
      );
      return deleted;
    });
  }
}
