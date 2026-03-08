import * as THREE from 'three';
import { LinkedList, type ListNode } from '../utils/LinkedList';

export class WaypointList {
  list = new LinkedList<THREE.Vector3>();
  currentNode: ListNode<THREE.Vector3> | null = null;

  constructor(target: THREE.Vector3) {
    this.currentNode = this.list.append(target.clone());
  }

  get current(): THREE.Vector3 | null {
    return this.currentNode?.data ?? null;
  }

  get isComplete(): boolean {
    return this.currentNode === null;
  }

  popCurrent(): void {
    if (!this.currentNode) return;
    const next = this.currentNode.next;
    this.list.remove(this.currentNode);
    this.currentNode = next;
  }

  insertBeforeCurrent(position: THREE.Vector3): void {
    if (!this.currentNode) return;
    const newNode = this.list.insertBefore(this.currentNode, position.clone());
    this.currentNode = newNode;
  }

  getAll(): THREE.Vector3[] {
    return this.list.toArray();
  }
}
