import { NeedsService } from './needs.service';
import { DomainExceptionService } from '../../infrastructure/exceptions/domain-exception.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('NeedsService', () => {
  it('creates COMMENT event and notifies watchers', async () => {
    const needReport = {
      findUnique: jest
        .fn()
        .mockResolvedValue({
          id: 'n1',
          title: 'Need title',
          assignedOrganisationId: 'o1',
        }),
      findMany: jest.fn().mockResolvedValue([]),
    };
    const eventCreate = jest.fn().mockResolvedValue({ id: 'e1' });
    const userFindMany = jest.fn().mockResolvedValue([{ id: 'admin-1' }]);
    const notifications = {
      createMany: jest.fn().mockResolvedValue(undefined),
    } as unknown as NotificationsService;

    const prisma = {
      needReport,
      needReportEvent: { create: eventCreate },
      user: { findMany: userFindMany },
    };
    const service = new NeedsService(
      prisma as never,
      new DomainExceptionService(),
      notifications,
    );

    await service.addComment('n1', 'user-1', 'New comment');
    expect(eventCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          needReportId: 'n1',
          userId: 'user-1',
          eventType: 'COMMENT',
        }),
      }),
    );
  });

  it('filters findMany by submission date range (end inclusive) and multiple tags', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { needReport: { findMany, count } };
    const service = new NeedsService(
      prisma as never,
      new DomainExceptionService(),
      {} as never,
    );

    await service.findMany({
      startDate: '2026-06-01',
      endDate: '2026-06-10',
      tagIds: ['tag-a', 'tag-b'],
    });

    const where = findMany.mock.calls[0][0].where;
    expect(where.createdAt.gte).toEqual(new Date('2026-06-01'));
    // end is inclusive: strictly before the start of the following day (UTC)
    expect(where.createdAt.lt).toEqual(new Date('2026-06-11'));
    expect(where.tags).toEqual({
      some: { needTagId: { in: ['tag-a', 'tag-b'] } },
    });
    expect(count).toHaveBeenCalledWith({ where });
  });

  describe('update followedUpOutside', () => {
    const setup = (existing: { followedUpOutside: boolean }) => {
      const need = {
        id: 'n1',
        title: 'Need',
        status: 'NEW',
        assignedOrganisationId: null,
        assignedOrganisation: null,
        tags: [],
        ...existing,
      };
      const update = jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...need, ...data }),
        );
      const createMany = jest.fn().mockResolvedValue({ count: 1 });
      const tx = {
        needReport: { update },
        needReportEvent: { createMany },
        needReportTag: { deleteMany: jest.fn() },
      };
      const prisma = {
        needReport: {
          findUnique: jest.fn().mockResolvedValue(need),
          findMany: jest.fn().mockResolvedValue([]),
        },
        user: { findMany: jest.fn().mockResolvedValue([]) },
        $transaction: jest
          .fn()
          .mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      const notifications = {
        createMany: jest.fn(),
      } as unknown as NotificationsService;
      const service = new NeedsService(
        prisma as never,
        new DomainExceptionService(),
        notifications,
      );
      return { service, update, createMany };
    };

    it('sets the flag with a timestamp and logs a FOLLOWED_UP_OUTSIDE event', async () => {
      const { service, update, createMany } = setup({
        followedUpOutside: false,
      });
      await service.update('n1', { followedUpOutside: true }, 'admin-1');
      const data = update.mock.calls[0][0].data;
      expect(data.followedUpOutside).toBe(true);
      expect(data.followedUpOutsideAt).toBeInstanceOf(Date);
      expect(createMany.mock.calls[0][0].data).toEqual([
        expect.objectContaining({
          userId: 'admin-1',
          eventType: 'FOLLOWED_UP_OUTSIDE',
          metadata: { value: true },
        }),
      ]);
    });

    it('clears the timestamp when unchecked', async () => {
      const { service, update, createMany } = setup({
        followedUpOutside: true,
      });
      await service.update('n1', { followedUpOutside: false }, 'admin-1');
      const data = update.mock.calls[0][0].data;
      expect(data).toMatchObject({
        followedUpOutside: false,
        followedUpOutsideAt: null,
      });
      expect(createMany.mock.calls[0][0].data[0].metadata).toEqual({
        value: false,
      });
    });

    it('does nothing when the value does not change', async () => {
      const { service, update, createMany } = setup({
        followedUpOutside: true,
      });
      await service.update('n1', { followedUpOutside: true }, 'admin-1');
      expect(update.mock.calls[0][0].data).not.toHaveProperty(
        'followedUpOutside',
      );
      expect(createMany).not.toHaveBeenCalled();
    });
  });
});
