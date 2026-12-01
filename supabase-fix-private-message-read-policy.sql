drop policy if exists messages_read_visible on public.messages;
create policy messages_read_visible
  on public.messages for select to authenticated
  using (
    recipient_id is null
    or (
      ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id)
      and exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.user_a = sender_id and f.user_b = recipient_id)
            or (f.user_a = recipient_id and f.user_b = sender_id)
          )
      )
    )
  );
