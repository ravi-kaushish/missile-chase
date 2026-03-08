export interface ListNode<T> {
  data: T;
  next: ListNode<T> | null;
  prev: ListNode<T> | null;
}

export class LinkedList<T> {
  head: ListNode<T> | null = null;
  tail: ListNode<T> | null = null;
  length = 0;

  append(data: T): ListNode<T> {
    const node: ListNode<T> = { data, next: null, prev: this.tail };
    if (this.tail) {
      this.tail.next = node;
    } else {
      this.head = node;
    }
    this.tail = node;
    this.length++;
    return node;
  }

  prepend(data: T): ListNode<T> {
    const node: ListNode<T> = { data, next: this.head, prev: null };
    if (this.head) {
      this.head.prev = node;
    } else {
      this.tail = node;
    }
    this.head = node;
    this.length++;
    return node;
  }

  insertAfter(ref: ListNode<T>, data: T): ListNode<T> {
    const node: ListNode<T> = { data, next: ref.next, prev: ref };
    if (ref.next) {
      ref.next.prev = node;
    } else {
      this.tail = node;
    }
    ref.next = node;
    this.length++;
    return node;
  }

  insertBefore(ref: ListNode<T>, data: T): ListNode<T> {
    const node: ListNode<T> = { data, next: ref, prev: ref.prev };
    if (ref.prev) {
      ref.prev.next = node;
    } else {
      this.head = node;
    }
    ref.prev = node;
    this.length++;
    return node;
  }

  remove(node: ListNode<T>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }
    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }
    node.next = null;
    node.prev = null;
    this.length--;
  }

  toArray(): T[] {
    const result: T[] = [];
    let current = this.head;
    while (current) {
      result.push(current.data);
      current = current.next;
    }
    return result;
  }
}
